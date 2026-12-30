'use server'


import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { bandniQaytar, bandQil, birmaBir, boshqaAmaldagi, oziniki, TUZATISH, yangiGuvohnoma, yangila } from '@/lib/guvohnoma/takror'
import { tahrirSaqla, tahrirXabari } from '@/lib/guvohnoma/tahrir'
import { malumotOl, ozgarishlar } from '@/lib/guvohnoma/tahrir-matn'
import { logError } from '@/lib/log-error'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

type R = { ok: boolean; message: string; id?: number }

/** “Tekshirish kerak” arizasi: o‘sha odam (eskisi yangilanadi), boshqa odam (yangi guvohnoma) yoki rad */
export async function takrorQaror(id: number, qaror: 'osha' | 'boshqa' | 'rad', /** rad etilganda arizachiga yuboriladi */ sababIn = ''): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Qarorni faqat administrator qabul qiladi.') }
  if (!isId(id) || !['osha', 'boshqa', 'rad'].includes(qaror)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const sabab = str(sababIn, 300).trim().replace(/\.$/, '')
  if (qaror === 'rad' && sabab.length < 5) return { ok: false, message: 'Rad etish sababini tanlang yoki yozing, u arizachiga yuboriladi.' }
  const payload = await getPayloadClient()
  const o = { collection: 'memberships', depth: 0, overrideAccess: true } as const
  try {
    const r = await birmaBir(async (): Promise<R> => {
      const a = await payload.findByID({ ...o, id, disableErrors: true })
      if (a?.status !== 'tekshir' || a.certNo) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
      const eski = typeof a.dupOf === 'number' ? await payload.findByID({ ...o, id: a.dupOf, disableErrors: true }) : null
      if (qaror === 'osha' && (!eski?.certNo || guvohnomaHolati(eski, bugunSana()) !== 'haqiqiy')) return { ok: false, message: 'Avvalgi guvohnoma amalda emas, uni yangilab bo‘lmaydi.' }
      const tuzatish = a.checkReason === TUZATISH
      if (tuzatish && qaror === 'boshqa') return { ok: false, message: 'Bu yangi ariza emas, a’zoning o‘z guvohnomasini tuzatish so‘rovi.' }
      // so‘rov berilgandan keyin guvohnoma boshqa Telegram hisobiga o‘tgan bo‘lsa, eski hisob egasining so‘rovi kuchini yo‘qotadi
      if (oziniki(a.checkReason) && qaror === 'osha' && a.tgChat !== eski!.tgChat) return { ok: false, message: 'Guvohnoma boshqa Telegram hisobiga o‘tgan, bu so‘rovni qabul qilib bo‘lmaydi. Uni rad eting.' }
      if (qaror === 'boshqa') {
        const bor = await boshqaAmaldagi(payload, a, eski?.id)
        // boshqa a’zo topilsa, xodim shu sahifaning o‘zida u bilan solishtiradi
        if (bor && bor.id !== eski?.id) await payload.update({ ...o, id, data: { dupOf: bor.id } })
        if (bor) return { ok: false, message: `Bu odamda amaldagi guvohnoma bor: ${bor.certNo}. Ma’lumoti o‘zgargan bo‘lsa, “O‘sha odam” tugmasini bosing.` }
      }
      if (qaror !== 'rad' && typeof a.tgChat === 'number') {
        const c = await payload.findByID({ collection: 'tg-chats', id: a.tgChat, depth: 0, overrideAccess: true, disableErrors: true })
        if ((c?.blokSoni ?? 0) >= 2) return { ok: false, message: 'Bu odam ogohlantirilganidan keyin botni yana bloklagan, unga guvohnoma qayta berilmaydi. Istisno qilish uchun avvalgi guvohnomasini tiklang.' }
        if (c?.blokSoni && c.blocked) return { ok: false, message: 'Bu odam hozir botni bloklab turibdi. Guvohnoma u botni blokdan chiqargach beriladi.' }
      }
      if (!(await bandQil(id, qaror === 'rad' ? 'rad' : 'qabul'))) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
      const suhbat = typeof a.tgChat === 'number' ? a.tgChat : null
      try {
        if (qaror === 'rad') {
          if (suhbat) after(() => xabarBer(suhbat, tuzatish ? `Ma’lumotni tuzatish so‘rovingiz rad etildi, guvohnomangiz o‘zgarmadi.\nSababi: ${sabab}.\n\nSavolingiz bo‘lsa, shu yerga yozing.` : `A’zolik arizangiz rad etildi.\nSababi: ${sabab}.\n\nKamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`))
          await qayd('memberships', id, tuzatish ? 'Tuzatish so‘rovi rad etildi' : 'Ariza rad etildi', sabab)
          return { ok: true, message: tuzatish ? 'So‘rov rad etildi, guvohnoma o‘zgarmadi' : 'Ariza rad etildi' }
        }
        if (qaror === 'boshqa') {
          const m = await payload.update({ ...o, id, data: { ...(await yangiGuvohnoma(payload, a.birthDate!, a)), dupOf: null } })
          after(() => guvohnomaYubor(id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', true))
          await qayd('memberships', id, 'Boshqa odam deb topildi, guvohnoma berildi', m.certNo ?? undefined)
          return { ok: true, message: `Yangi guvohnoma berildi: ${m.certNo}` }
        }
        // tuzatish so‘rovi faqat ma’lumot maydonlarini almashtiradi: surat, telefon va Telegram hisobi o‘z o‘rnida qoladi
        if (tuzatish) await tahrirSaqla(payload, eski!, malumotOl(a))
        else await yangila(payload, eski!, a)
        // surat eski yozuvga o‘tdi, shuning uchun ariza suratni o‘chirmasdan olib tashlanadi
        await payload.delete({ ...o, id })
        const avvalgi = eski!.tgChat
        if (typeof avvalgi === 'number' && suhbat && avvalgi !== suhbat) after(() => xabarBer(avvalgi, `${eski!.certNo}-raqamli guvohnomangiz boshqa Telegram hisobiga bog‘landi, avvalgi shaxsiy havola endi ishlamaydi. Bu Siz bo‘lmasangiz, shu yerga yozing.`))
        after(() => tahrirXabari({ id: eski!.id, certNo: eski!.certNo, tgChat: suhbat ?? eski!.tgChat }, ozgarishlar(eski!, a), tuzatish ? 'sorov' : 'ozi', '', true))
        await qayd('memberships', eski!.id, 'O‘sha odam deb topildi, guvohnoma yangilandi', `Ariza № ${id}`)
        return { ok: true, message: `Eski guvohnoma yangilandi: ${eski!.certNo}`, id: eski!.id }
      } catch (e) {
        await bandniQaytar(id)
        throw e
      }
    })
    if (r.ok) after(() => guruhdaBelgila([`azo:${id}`], r.message))
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    revalidatePath('/boshqaruv')
    return r
  } catch (e) {
    logError('takror', e)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
