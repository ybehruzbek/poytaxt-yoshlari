'use server'

import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { faylYubor, matnYubor } from '@/lib/tgchat/yozish'
import { xodimdanYetakchiga } from '@/lib/yetakchi/suhbat'
import { TgXato } from '@/lib/tgchat/api'
import { logError } from '@/lib/log-error'

import { getPayloadClient } from './auth'
import { after } from './keyin'
import { isId, str } from './guard'
import { suhbatXodimi } from './suhbat'
import { ruxsatYoq } from './ruxsat'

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
  const f = fd.get('fayl')
  const fayl = f instanceof File && f.size > 0 ? f : null
  if (!isId(id) || (!matn && !fayl)) return { ok: false, message: 'Javob matnini yozing yoki fayl biriktiring.' }
  if (matn.length > 4000) return { ok: false, message: 'Xabar 4000 belgidan oshmasin.' }
  if (fayl && fayl.size > FAYL_MAX) return { ok: false, message: 'Fayl hajmi 10 MB dan oshmasin.' }
  if (fayl && !KENGAYTMA.test(fayl.name)) return { ok: false, message: 'Faqat PDF, rasm, Word, Excel yoki PowerPoint fayl yuboriladi.' }
  const payload = await getPayloadClient()
  const chat = await payload.findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!chat) return { ok: false, message: 'Suhbat topilmadi.' }
  try {
    if (fayl) {
      const izoh = matn.length <= 1024 ? matn : ''
      await faylYubor(chat, { data: Buffer.from(await fayl.arrayBuffer()), nom: fayl.name.slice(-120), tur: fayl.type || 'application/octet-stream', rasm: /\.(jpe?g|png)$/i.test(fayl.name) }, izoh || undefined, user.name)
      if (matn && !izoh) await matnYubor(chat, matn, user.name)
    } else await matnYubor(chat, matn, user.name)
    await payload.update({ collection: 'tg-chats', id, data: { unread: 0 }, overrideAccess: true })
    after(() => guruhdaBelgila([], 'Javob berildi', `suhbat:${id}`))
    return { ok: true, message: 'Yuborildi' }
  } catch (e) {
    logError('telegram-javob', e)
    return { ok: false, message: e instanceof TgXato && e.kod === 403 ? 'Yuborilmadi: foydalanuvchi botni bloklagan.' : 'Yuborilmadi. Telegram bilan aloqani tekshirib, qayta urinib ko‘ring.' }
  }
}

export async function suhbatYopish(id: number, yopiq: boolean): Promise<R> {
  if (!(await suhbatXodimi())) return ruxsat()
  if (!isId(id) || typeof yopiq !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  await (await getPayloadClient()).update({ collection: 'tg-chats', id, data: { closed: yopiq, unread: 0, ...(yopiq && { kutAt: null }) }, overrideAccess: true })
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
