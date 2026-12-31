'use server'

import { anketaOl, anketaSorov, maxfiyOch, SOROV_MATNI } from '@/lib/anketa/baza'
import { HAMMA_MAYDON } from '@/lib/anketa/maydonlar'
import { guvohnomaHolati, isDaraja } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { sekin } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'

import { iqtidorChatlari, IQTIDOR_KALIT, type IqtidorSorov, KORILDI, matnli } from './anketa'
import { maxfiyQayd, maxfiyRuxsat, QAYD_XATO } from './anketa-ruxsat'
import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { qayd } from './jurnal'
import { after, revalidatePath } from './keyin'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }

/** Yopiq ma’lumot: faqat administratorga, sababi yozilgandan keyin. Kim, qachon va nima uchun ko‘rgani jurnalda qoladi */
export async function anketaMaxfiy(id: number, sababIn: string): Promise<R & { q?: Record<string, string> }> {
  const yoq = await maxfiyRuxsat()
  if (yoq) return { ok: false, message: await ruxsatYoq(yoq) }
  const sabab = str(sababIn, 200).trim()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (sabab.length < 5) return { ok: false, message: 'Nima uchun kerakligini yozing, masalan: safar ro‘yxati.' }
  const a = await anketaOl(id)
  const j = a?.toliqAt ? maxfiyOch(a) : null
  if (!j) return { ok: false, message: a?.toliqAt ? 'Ma’lumotni ochib bo‘lmadi: shifrlash kaliti almashgan.' : 'Anketa hali to‘ldirilmagan.' }
  if (!(await maxfiyQayd(id, KORILDI, sabab))) return { ok: false, message: QAYD_XATO }
  revalidatePath(`/boshqaruv/azolar/${id}`)
  return { ok: true, message: 'Ochildi', q: Object.fromEntries(HAMMA_MAYDON.filter((m) => m.maxfiy).map((m) => [m.k, matnli(m, j)])) }
}

/** A’zodan anketani to‘ldirish yoki yangilash so‘raladi: Telegramga havola boradi */
export async function anketaSora(id: number): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Anketani faqat administrator so‘raydi.') }
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const m = await (await getPayloadClient()).findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
    if (!m || guvohnomaHolati(m, bugunSana()) !== 'haqiqiy') return { ok: false, message: 'A’zolik guvohnomasi amalda emas.' }
    if (!isDaraja(m.level) || m.level === 'azo') return { ok: false, message: 'Anketa “Faol” va undan yuqori bosqichdagi a’zolardan so‘raladi.' }
    const a = await anketaOl(id)
    if (a?.sorovAt && Date.now() - new Date(a.sorovAt).getTime() < 86_400_000) return { ok: false, message: 'Bu a’zodan oxirgi 24 soat ichida so‘ralgan.' }
    if (!(await anketaSorov(id, m.level, a?.toliqAt ? SOROV_MATNI.yangilash : SOROV_MATNI.bor))) return { ok: false, message: 'A’zoning Telegram hisobi bog‘lanmagan.' }
    await qayd('memberships', id, a?.toliqAt ? 'Anketani yangilash so‘raldi' : 'Anketa so‘raldi')
    revalidatePath(`/boshqaruv/azolar/${id}`)
    return { ok: true, message: 'So‘rov Telegram orqali yuborildi' }
  } catch (e) {
    logError('anketa-sora', e)
    return { ok: false, message: 'Yuborib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Anketa yig‘ishni yoqish yoki to‘xtatish */
export async function anketaYoq(on: boolean): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Buni faqat administrator o‘zgartiradi.') }
  if (typeof on !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const p = await getPayloadClient()
  await p.updateGlobal({ slug: 'anketa-sozlama', data: { yoqilgan: on }, overrideAccess: true })
  p.logger.info(`[anketa] yig‘ish ${on ? 'yoqildi' : 'to‘xtatildi'}: xodim #${(await getUser())?.id}`)
  revalidatePath('/boshqaruv/iqtidorlar')
  return { ok: true, message: on ? 'Anketa yig‘ish yoqildi: endi yuqori bosqich anketadan keyin beriladi' : 'Anketa yig‘ish to‘xtatildi: bosqich ma’qullangan zahoti beriladi' }
}

let yuborilmoqda = false
/** Saralangan a’zolarga xabar: Kengash nomidan har birining o‘z suhbatiga boradi */
export async function iqtidorXabar(sIn: IqtidorSorov, matnIn: string, soni: number): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Ko‘pchilikka xabarni faqat administrator yuboradi.') }
  const matn = str(matnIn, 2001).trim()
  if (matn.length < 10 || matn.length > 2000) return { ok: false, message: 'Xabar 10–2000 belgidan iborat bo‘lsin.' }
  const s = Object.fromEntries(IQTIDOR_KALIT.flatMap((k) => (typeof sIn?.[k] === 'string' ? [[k, sIn[k]]] : []))) as IqtidorSorov
  const l = await iqtidorChatlari(s)
  if (!l.length) return { ok: false, message: 'Telegrami ochiq a’zo topilmadi.' }
  // ro‘yxat shu orada o‘zgargan bo‘lsa, kutilmagan odamlarga ketib qolmasin
  if (l.length !== soni) return { ok: false, message: `Ro‘yxat o‘zgardi: endi ${l.length} kishi. Tekshirib, qayta yuboring.` }
  if (yuborilmoqda) return { ok: false, message: 'Avvalgi xabar hali yuborilmoqda. Birozdan keyin urinib ko‘ring.' }
  yuborilmoqda = true
  ;(await getPayloadClient()).logger.info(`[iqtidorlar] xabar yuborildi: xodim #${user.id}, ${l.length} kishi`)
  after(async () => {
    try {
      // xodim javobi sifatida emas, botning xabari bo‘lib ketadi: javob kutayotgan savollar navbatdan chiqib ketmaydi
      for (const id of l) {
        await sekin()
        await xabarBer(id, matn)
      }
    } finally {
      yuborilmoqda = false
    }
  })
  return { ok: true, message: `Xabar ${l.length} kishiga yuborilmoqda` }
}
/** Xabar nechta odamga borishi: yuborishdan oldin ko‘rsatiladi */
export async function iqtidorSoni(s: IqtidorSorov): Promise<number> {
  if ((await getUser())?.role !== 'admin') return 0
  return (await iqtidorChatlari(Object.fromEntries(IQTIDOR_KALIT.flatMap((k) => (typeof s?.[k] === 'string' ? [[k, s[k]]] : []))) as IqtidorSorov)).length
}
