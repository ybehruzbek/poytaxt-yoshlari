'use server'

import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { boshqaGuvohnoma, tahrirSaqla, tahrirTekshir, tahrirXabari } from '@/lib/guvohnoma/tahrir'
import { malumotOl, ozgarishlar, type TahrirMalumot } from '@/lib/guvohnoma/tahrir-matn'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { birmaBir, TUZATISH } from '@/lib/guvohnoma/takror'
import { logError } from '@/lib/log-error'
import { qulfdaYangila } from '@/lib/qulf'

import { getPayloadClient, getUser } from './auth'
import { after, revalidatePath } from './keyin'
import { isId } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

type R = { ok: boolean; message: string }
const IZOH_MAX = 500

/** Xodim a’zoning guvohnomasidagi xatoni tuzatadi: raqami o‘zgarmaydi, a’zoga botda nima o‘zgargani tushuntiriladi. `asl` — xodim ko‘rib turgan ma’lumot */
export async function guvohnomaTahrir(id: number, asl: TahrirMalumot, yangi: TahrirMalumot, izoh: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: await ruxsatYoq() }
  if (!isId(id) || !asl || !yangi || typeof izoh !== 'string' || izoh.length > IZOH_MAX) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const payload = await getPayloadClient()
    const egasi = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
    const t = await tahrirTekshir(yangi, false, egasi?.tgChat)
    if ('xato' in t) return { ok: false, message: t.xato }
    const r = await birmaBir(async (): Promise<R> => {
      const m = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (!m?.certNo || guvohnomaHolati(m, bugunSana()) === 'bekor') return { ok: false, message: 'Guvohnoma topilmadi yoki bekor qilingan.' }
      if (ozgarishlar(malumotOl(asl), m).length) return { ok: false, message: 'Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qaytadan tuzating.' }
      const boshqa = await boshqaGuvohnoma(payload, id, t.data)
      if (boshqa) return { ok: false, message: `Shu ism va tug‘ilgan sana bilan boshqa guvohnoma bor: ${boshqa.certNo}.` }
      const l = await tahrirSaqla(payload, m, t.data)
      if (!l.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
      after(() => tahrirXabari(m, l, 'kengash', izoh.trim()))
      await qayd('memberships', id, 'Guvohnoma ma’lumoti tuzatildi', izoh || undefined)
      return { ok: true, message: m.tgChat ? 'Guvohnoma tuzatildi, a’zoga xabar yuborilmoqda' : 'Guvohnoma tuzatildi. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering' }
    })
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    return r
  } catch (e) {
    logError('tahrir', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Tekshiruvdagi ariza: guvohnomasi hali berilmagan va a’zoning o‘z tuzatish so‘rovi emas */
const ochiqAriza = async (id: number) => {
  const m = await (await getPayloadClient()).findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
  return m && m.status === 'tekshir' && !m.certNo && m.checkReason !== TUZATISH ? m : null
}
const YOPILGAN: R = { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan yoki shu orada o‘zgargan. Sahifani yangilang.' }

/** Tekshiruvdagi arizaning o‘qish joyi ro‘yxatdagi OTTga almashtiriladi. `korilgan` — xodim ko‘rib turgan nom */
export async function arizaJoyi(id: number, korilgan: string, ott: string): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Arizani faqat administrator tuzatadi.') }
  if (!isId(id) || typeof korilgan !== 'string' || typeof ott !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const h = (await ottlarRoyxati()).find((x) => x.ott.includes(ott))
  if (!h) return { ok: false, message: 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.' }
  const m = await ochiqAriza(id)
  if (!m || m.place !== korilgan) return YOPILGAN
  if (!(await qulfdaYangila('memberships', id, { place: ott, region: h.hudud, band: 'talaba' }, sql`"status" = 'tekshir' AND "cert_no" IS NULL AND "place" = ${korilgan}`))) return YOPILGAN
  await qayd('memberships', id, 'Arizadagi o‘qish joyi to‘g‘rilandi', `${korilgan} → ${ott}`)
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  return { ok: true, message: 'O‘qish joyi to‘g‘rilandi' }
}

/** Tekshiruvdagi arizaning boshqa ma’lumotini tuzatish (ism, sana, hudud…). Guvohnoma hali yo‘q, shuning uchun a’zoga xabar bormaydi */
export async function arizaTahrir(id: number, asl: TahrirMalumot, yangi: TahrirMalumot): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Arizani faqat administrator tuzatadi.') }
  if (!isId(id) || !asl || !yangi) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const m = await ochiqAriza(id)
    const t = await tahrirTekshir(yangi, false, m?.tgChat)
    if ('xato' in t) return { ok: false, message: t.xato }
    if (!m || ozgarishlar(malumotOl(asl), m).length) return YOPILGAN
    const l = ozgarishlar(m, t.data)
    if (!l.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
    const d = t.data
    const data = { ...Object.fromEntries(l.map((o) => [o.k, d[o.k] || null])), name: [d.lastName, d.firstName, d.patronymic].join(' '), birthYear: Number(d.birthDate.slice(0, 4)) }
    if (!(await qulfdaYangila('memberships', id, data, sql`"status" = 'tekshir' AND "cert_no" IS NULL AND "updated_at" = ${m.updatedAt}::timestamptz`))) return YOPILGAN
    await qayd('memberships', id, 'Arizadagi ma’lumot tuzatildi', l.map((o) => `${o.t}: ${o.eski || 'yo‘q'} → ${o.yangi || 'yo‘q'}`).join('; '))
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    return { ok: true, message: 'Ariza tuzatildi. Endi guvohnoma berishingiz mumkin.' }
  } catch (e) {
    logError('ariza-tahrir', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
