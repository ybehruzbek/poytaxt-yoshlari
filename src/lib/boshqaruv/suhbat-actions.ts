'use server'

import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { faylYubor, matnYubor } from '@/lib/tgchat/yozish'
import { xodimdanYetakchiga } from '@/lib/yetakchi/suhbat'
import { TgXato } from '@/lib/tgchat/api'
import { logError } from '@/lib/log-error'

import { isMavzu, type Mavzu, mavzuBelgisi } from '@/lib/mavzu'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { ijroMalumoti, type IjroBlokM } from './ijro'
import { getPayloadClient } from './auth'
import { murojaatgaJavob } from './ijro-actions'
import { type JurnalQator, qayd, tarix } from './jurnal'
import { after, revalidatePath } from './keyin'
import { isId, str } from './guard'
import { shaxs, type ShaxsQator } from './shaxs'
import { type MurojaatTuri, suhbatXodimi } from './suhbat'
import { ruxsatYoq } from './ruxsat'
import { ustunYoz } from './ustun'

type R = { ok: boolean; message: string }
const ruxsat = async (): Promise<R> => ({ ok: false, message: await ruxsatYoq() })
const FAYL_MAX = 10 * 1024 * 1024
const KENGAYTMA = /\.(pdf|jpe?g|png|webp|docx?|xlsx?|pptx?)$/i

/** Xodimning javobi: matn, fayl yoki ikkalasi. Odamga bot nomidan boradi, suhbatda “Kengash” deb ko‘rinadi. Kim yozgani faqat bazada qoladi. */
export async function javobYubor(fd: FormData): Promise<R> {
  const user = await suhbatXodimi()
  if (!user) return ruxsat()
  const id = Number(fd.get('id'))
  const matn = str(fd.get('matn'), 4001).trim()
  const mur = Number(fd.get('murojaat')) || 0
  const f = fd.get('fayl')
  const fayl = f instanceof File && f.size > 0 ? f : null
  if (mur) return murojaatJavobi(mur, id, matn, fayl, fd.get('yop') === '1', user.name)
  if (!isId(id) || (!matn && !fayl)) return { ok: false, message: 'Javob matnini yozing yoki fayl biriktiring.' }
  if (matn.length > 4000) return { ok: false, message: 'Xabar 4000 belgidan oshmasin.' }
  const fx = fayl && faylXatosi(fayl)
  if (fx) return { ok: false, message: fx }
  const payload = await getPayloadClient()
  const chat = await payload.findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!chat) return { ok: false, message: 'Suhbat topilmadi.' }
  try {
    if (fayl) {
      const izoh = matn.length <= 1024 ? matn : ''
      await faylYubor(chat, await faylOl(fayl), izoh || undefined, user.name)
      if (matn && !izoh) await matnYubor(chat, matn, user.name)
    } else await matnYubor(chat, matn, user.name)
    await payload.update({ collection: 'tg-chats', id, data: { unread: 0 }, overrideAccess: true })
    after(() => guruhdaBelgila([], 'Javob berildi', `suhbat:${id}`))
    return { ok: true, message: 'Yuborildi' }
  } catch (e) {
    return yuborilmadi(e)
  }
}

const faylXatosi = (f: File) => (f.size > FAYL_MAX ? 'Fayl hajmi 10 MB dan oshmasin.' : !KENGAYTMA.test(f.name) ? 'Faqat PDF, rasm, Word, Excel yoki PowerPoint fayl yuboriladi.' : null)
const faylOl = async (f: File) => ({ data: Buffer.from(await f.arrayBuffer()), nom: f.name.slice(-120), tur: f.type || 'application/octet-stream', rasm: /\.(jpe?g|png)$/i.test(f.name) })
const yuborilmadi = (e: unknown): R => {
  logError('telegram-javob', e)
  return { ok: false, message: e instanceof TgXato && e.kod === 403 ? 'Yuborilmadi: foydalanuvchi botni bloklagan.' : 'Yuborilmadi. Telegram bilan aloqani tekshirib, qayta urinib ko‘ring.' }
}

/** Murojaatga rasmiy javob: raqami bilan boradi, ijro tarixiga yoziladi va xohlasa, murojaat yopiladi. `suhbatId` manfiy — odamning Telegrami yo‘q */
async function murojaatJavobi(mur: number, suhbatId: number, matn: string, fayl: File | null, yop: boolean, kim: string): Promise<R> {
  if (!isId(mur)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (matn.length < 10) return { ok: false, message: 'Murojaatga javob kamida 10 ta belgidan iborat bo‘lsin.' }
  if (matn.length > 3000) return { ok: false, message: 'Murojaatga javob 3000 belgidan oshmasin.' }
  const fx = fayl && faylXatosi(fayl)
  if (fx) return { ok: false, message: fx }
  const a = await (await getPayloadClient()).findByID({ collection: 'appeals', id: mur, depth: 1, overrideAccess: true, disableErrors: true })
  const chat = a?.tgChat && typeof a.tgChat === 'object' ? a.tgChat : null
  // ochiq oynadagi suhbat va murojaat bitta odamniki bo‘lishi shart
  if (!a || (chat ? chat.id : -a.id) !== suhbatId) return { ok: false, message: 'Murojaat bu suhbatga tegishli emas. Sahifani yangilang.' }
  if (a.status === 'yopildi') return { ok: false, message: 'Murojaat allaqachon yopilgan. Oddiy xabar sifatida yuboring.' }
  if (a.ijro === 'yetakchida' || a.ijro === 'natija') return { ok: false, message: 'Murojaat yetakchi ijrosida. Natijasini qabul qiling yoki uni Kengashga qaytarib oling.' }
  if (fayl && !chat) return { ok: false, message: 'Bu odamning Telegrami yo‘q, fayl yuborib bo‘lmaydi.' }
  // fayl birinchi ketadi: u yetib bormasa, murojaat yopilib qolmaydi
  if (fayl && chat) {
    try {
      await faylYubor(chat, await faylOl(fayl), undefined, kim)
    } catch (e) {
      return yuborilmadi(e)
    }
  }
  const r = await murojaatgaJavob(mur, matn, yop)
  if (r.ok && chat) await (await getPayloadClient()).update({ collection: 'tg-chats', id: chat.id, data: { unread: 0 }, overrideAccess: true })
  return r
}

/**
 * Mavzuni xodim o‘zi tanlaydi. Murojaat bo‘yicha tanlansa, uning turi ham almashadi: shikoyat, taklif, qolgani — ariza.
 * Odamga bu haqda xabar bormaydi.
 */
export async function mavzuQoy(suhbatId: number, mavzu: Mavzu, murojaat: number | null): Promise<R> {
  if (!(await suhbatXodimi())) return ruxsat()
  if (!isMavzu(mavzu) || !Number.isInteger(suhbatId) || !isId(Math.abs(suhbatId)) || (murojaat !== null && !isId(murojaat))) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  const mur = murojaat ?? (suhbatId < 0 ? -suhbatId : null)
  if (mur) {
    const a = await payload.findByID({ collection: 'appeals', id: mur, depth: 0, overrideAccess: true, disableErrors: true })
    if (!a || (typeof a.tgChat === 'number' ? a.tgChat : -a.id) !== suhbatId) return { ok: false, message: 'Murojaat bu suhbatga tegishli emas. Sahifani yangilang.' }
    const type: MurojaatTuri = mavzu === 'shikoyat' || mavzu === 'taklif' ? mavzu : 'ariza'
    if (a.type !== type) {
      await ustunYoz('appeals', mur, 'type', type)
      await qayd('appeals', mur, `Mavzu: ${mavzuBelgisi(mavzu).t}`)
    }
  }
  if (suhbatId > 0) await payload.update({ collection: 'tg-chats', id: suhbatId, data: { mavzu, mavzuQol: true, mavzuAt: new Date().toISOString() }, overrideAccess: true })
  revalidatePath('/boshqaruv')
  return { ok: true, message: `Mavzu: ${mavzuBelgisi(mavzu).t}` }
}

export type YonMalumot = {
  odam: { ism: string; joy: string; pochta: string; yetakchi: string; yozuvlar: ShaxsQator[] } | null
  murojaat: { id: number; ijro: IjroBlokM; izoh: string; tarix: JurnalQator[] } | null
}
/** Yon ustun: odam kim, yozuvlari va tanlangan murojaat bo‘yicha amallar. Lenta kabi har soniyada emas, suhbat ochilganda va amaldan keyin olinadi */
export async function yonMalumot(suhbatId: number, murojaat: number | null): Promise<YonMalumot | null> {
  if (!(await suhbatXodimi())) return null
  if (!Number.isInteger(suhbatId) || !isId(Math.abs(suhbatId)) || (murojaat !== null && !isId(murojaat))) return null
  const payload = await getPayloadClient()
  const [s, a] = await Promise.all([suhbatId > 0 ? shaxs(suhbatId) : null, murojaat ? payload.findByID({ collection: 'appeals', id: murojaat, depth: 1, overrideAccess: true, disableErrors: true }) : null])
  const oziniki = a && (a.tgChat && typeof a.tgChat === 'object' ? a.tgChat.id : -a.id) === suhbatId
  const [y, ijro, t] = await Promise.all([s?.joy ? amaldagiYetakchi(s.joy) : null, oziniki ? ijroMalumoti(a) : null, oziniki ? tarix('appeals', a.id) : []])
  return {
    odam: s && { ism: s.ism, joy: s.joy, pochta: s.pochta, yetakchi: y?.name ?? '', yozuvlar: s.yozuvlar.filter((x) => !x.kalit.startsWith('appeals-')) },
    murojaat: oziniki && ijro ? { id: a.id, ijro, izoh: a.note ?? '', tarix: t } : null,
  }
}

export async function suhbatYopish(id: number, yopiq: boolean): Promise<R> {
  if (!(await suhbatXodimi())) return ruxsat()
  if (!isId(id) || typeof yopiq !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  if (yopiq) {
    const ochiq = (await payload.find({ collection: 'appeals', where: { and: [{ tgChat: { equals: id } }, { status: { not_equals: 'yopildi' } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    if (ochiq) return { ok: false, message: `Ochiq murojaati bor: № ${ochiq.id}. Avval unga javob bering yoki uni yoping.` }
  }
  await payload.update({ collection: 'tg-chats', id, data: { closed: yopiq, unread: 0, ...(yopiq && { kutAt: null }) }, overrideAccess: true })
  return { ok: true, message: yopiq ? 'Suhbat yopildi' : 'Suhbat qayta ochildi' }
}

/** Minnatdorlik yoki takroriy xabar: javob yozilmaydi, suhbat navbatdan chiqadi. Yangi xabar kelsa, yana kutadi */
export async function javobShartEmas(id: number): Promise<R> {
  if (!(await suhbatXodimi())) return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  await (await getPayloadClient()).update({ collection: 'tg-chats', id, data: { kutAt: null, unread: 0 }, overrideAccess: true })
  after(() => guruhdaBelgila([], 'Javob shart emas', `suhbat:${id}`))
  return { ok: true, message: 'Navbatdan chiqarildi' }
}

/** Savolni odamning o‘z yoshlar yetakchisi hal qiladi: xabari unga o‘tadi, javobi odamga to‘g‘ridan to‘g‘ri boradi */
export async function yetakchigaYubor(id: number): Promise<R> {
  const user = await suhbatXodimi()
  if (!user) return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const r = await xodimdanYetakchiga(id)
    if (r.ok) after(() => guruhdaBelgila([], 'Yetakchisiga yuborildi', `suhbat:${id}`))
    return r
  } catch (e) {
    logError('suhbat-yetakchiga', e)
    return { ok: false, message: 'Yuborib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

export type TayyorJavob = { id: number; text: string }
export async function tayyorQosh(matn: string): Promise<R & { javob?: TayyorJavob }> {
  if (!(await suhbatXodimi())) return ruxsat()
  const text = str(matn, 2000).trim()
  if (text.length < 3) return { ok: false, message: 'Avval javob matnini yozing.' }
  const payload = await getPayloadClient()
  if ((await payload.count({ collection: 'tg-replies', overrideAccess: true })).totalDocs >= 50) return { ok: false, message: 'Tayyor javoblar soni 50 tadan oshmasin.' }
  const d = await payload.create({ collection: 'tg-replies', data: { text }, overrideAccess: true })
  return { ok: true, message: 'Tayyor javoblarga qo‘shildi', javob: { id: d.id, text } }
}

export async function tayyorOchir(id: number): Promise<R> {
  if (!(await suhbatXodimi())) return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  await (await getPayloadClient()).delete({ collection: 'tg-replies', id, overrideAccess: true })
  return { ok: true, message: 'Tayyor javob o‘chirildi' }
}
