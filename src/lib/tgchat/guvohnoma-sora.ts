import 'server-only'

import type { Where } from 'payload'

import { ikkiPdf, kartaJpeg } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { type Hujjat, ruscha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import type { TgChat } from '@/payload-types'

import { tg } from './api'
import { db, faylYubor, matnYubor, type Tugma } from './yozish'

export const GUVOHNOMA_BUYRUQ = /^\/guvohnoma(?:@\w+)?\s*$|^(?:mening )?guvohnomam$/i
const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')

/** Shu odamning amaldagi guvohnomalari: a’zolik, yetakchi yoki koordinator, volontyor */
async function amaldagilar(chat: number): Promise<Hujjat[]> {
  const p = await db()
  const where: Where = { and: [{ tgChat: { equals: chat } }, { certNo: { exists: true } }] }
  const o = { where, sort: '-createdAt', limit: 10, depth: 0, pagination: false, overrideAccess: true } as const
  const [a, r, v] = await Promise.all([p.find({ collection: 'memberships', ...o }), p.find({ collection: 'officers', ...o }), p.find({ collection: 'volunteers', ...o })])
  const joriy = <T extends { status?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null }>(l: T[]) => l.find((x) => guvohnomaHolati(x, bugunSana()) === 'haqiqiy')
  const [m, q, w] = [joriy(a.docs), joriy(r.docs), joriy(v.docs)]
  return [...(m ? [{ tur: 'azo', m } as Hujjat] : []), ...(q ? [{ tur: 'rahbar', m: q } as Hujjat] : []), ...(w ? [{ tur: 'volontyor', m: w } as Hujjat] : [])]
}

/** /guvohnoma: qaysi ko‘rinishi kerakligini so‘raydi. `jim` — guvohnomasi yo‘q odamga hech narsa yozilmaydi (til almashtirilganda) */
export async function guvohnomaSora(chat: TgChat, jim = false): Promise<void> {
  if (!(await amaldagilar(chat.id)).length) {
    if (!jim) await matnYubor(chat, 'Sizda amaldagi guvohnoma topilmadi. A’zolik arizasini to‘ldirsangiz, u shu yerga keladi.')
    return
  }
  await tg('sendMessage', {
    chat_id: chat.chatId,
    text: 'Guvohnomangizni qaysi ko‘rinishda yuboraylik?\n\nRaqami, muddati va QR kodi ikkalasida bir xil.',
    reply_markup: { inline_keyboard: [[{ text: 'O‘zbekcha-ruscha', callback_data: 'g:ru' }], [{ text: 'O‘zbekcha-inglizcha', callback_data: 'g:uz' }]] },
  })
}

const oxirgi = new Map<string, number>()
/** Tugma bosildi: karta rasmi va ikki xil PDF yuboriladi. Qaytgan matn qisqa bildirishnoma bo‘lib chiqadi */
export async function guvohnomaTugma(chat: TgChat, data: string): Promise<string | undefined> {
  if (data !== 'g:ru' && data !== 'g:uz') return
  const ru = data === 'g:ru'
  const k = `${chat.id}:${data}`
  // PDF og‘ir chiziladi: ketma-ket bosilganda bir marta yuboriladi
  if (Date.now() - (oxirgi.get(k) ?? 0) < 60_000) return 'Guvohnoma yuborilmoqda, biroz kuting.'
  if (navbatTola()) return 'Hozir so‘rovlar ko‘p. Bir daqiqadan keyin qayta bosing.'
  if (oxirgi.size > 5000) oxirgi.clear()
  oxirgi.set(k, Date.now())
  void yubor(chat, ru).catch((e) => (oxirgi.delete(k), logError('guvohnoma-sora', e)))
  return 'Guvohnoma tayyorlanmoqda, shu yerga keladi.'
}
async function yubor(chat: TgChat, ru: boolean): Promise<void> {
  const oxiri = ru ? '-RU' : ''
  let ism = true
  for (const x of await amaldagilar(chat.id)) {
    const h = ru ? await ruscha(x) : x
    const raqam = h.m.certNo
    if (ru && !h.ru?.ism) ism = false
    await faylYubor(chat, { data: await navbatda(() => kartaJpeg(h), 'karta'), nom: `guvohnoma-${raqam}${oxiri}.jpg`, tur: 'image/jpeg', rasm: true }, `Guvohnoma raqami: ${raqam}`)
    const pdf = await navbatda(() => ikkiPdf(h))
    await faylYubor(chat, { data: pdf.karta, nom: `guvohnoma-${raqam}${oxiri}.pdf`, tur: 'application/pdf' }, 'Karta printeri yoki bosmaxona uchun PDF: 85,6 × 54 mm.')
    await faylYubor(chat, { data: pdf.a4, nom: `guvohnoma-${raqam}${oxiri}-A4.pdf`, tur: 'application/pdf' }, 'Oddiy printer uchun A4 varaq. 100% o‘lchamda chop eting, belgilar bo‘yicha qirqib, o‘rtasidan buking.')
  }
  if (ism) return
  const url = `${SITE}/uz/kabinet/guvohnomalarim`
  const t: Tugma = url.startsWith('https://') ? { text: 'Ismni tasdiqlash', web_app: { url } } : { text: 'Ismni tasdiqlash', url }
  await tg('sendMessage', { chat_id: chat.chatId, text: 'Guvohnomada ismingiz kirillcha ham chiqishi uchun uning yozilishini kabinetda bir marta tasdiqlang, keyin guvohnomani qayta oling.', reply_markup: { inline_keyboard: [[t]] } })
}
