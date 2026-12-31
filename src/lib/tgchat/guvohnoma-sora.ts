import 'server-only'

import type { Where } from 'payload'

import { ikkiPdf, kartaJpeg } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { type Hujjat, ruscha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatHolati, navbatTola } from '@/lib/guvohnoma/navbat'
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
    reply_markup: { inline_keyboard: [[{ text: 'Ruscha-inglizcha', callback_data: 'g:ru' }], [{ text: 'O‘zbekcha-inglizcha', callback_data: 'g:uz' }]] },
  })
}

/** Shu odamga hozir yuborilayotgani: tugma ketma-ket bosilsa ham ikkinchi ish boshlanmaydi */
const ketmoqda = new Set<number>()
/** Bir vaqtda ko‘pi bilan shuncha odamga chiziladi: PDF og‘ir, yangi a’zolarning guvohnomasi kechikmasin */
const BIR_VAQTDA = 10
/** Bir ko‘rinish kuniga ko‘pi bilan shuncha marta: suhbat bir xil fayllar bilan to‘lmaydi */
const KUNIGA = 5

const PDF_TUGMA = /^g:p:(azo|rahbar|volontyor)$/
/** Tugma bosildi: karta rasmi va ikki xil PDF yuboriladi (karta ostidagi tugmada faqat shu guvohnomaning PDF’lari). Qaytgan matn qisqa bildirishnoma bo‘lib chiqadi */
export async function guvohnomaTugma(chat: TgChat, data: string): Promise<string | undefined> {
  const pdf = PDF_TUGMA.exec(data)?.[1] as Hujjat['tur'] | undefined
  if (!pdf && data !== 'g:ru' && data !== 'g:uz') return
  const ru = pdf ? chat.til === 'ru' : data === 'g:ru'
  if (ketmoqda.has(chat.id)) return 'Guvohnoma yuborilmoqda, biroz kuting.'
  if (ketmoqda.size >= BIR_VAQTDA || navbatTola(30) || navbatHolati().fon >= 60) return 'Hozir so‘rovlar ko‘p. Bir daqiqadan keyin qayta bosing.'
  ketmoqda.add(chat.id)
  let boshlandi = false
  try {
    const n = await (await db()).count({ collection: 'tg-messages', where: { and: [{ chat: { equals: chat.id } }, { dir: { equals: 'out' } }, { fileName: { like: ru ? '-RU-A4.pdf' : '-A4.pdf' } }, ...(ru ? [] : [{ fileName: { not_like: '-RU' } }]), { createdAt: { greater_than: new Date(Date.now() - 86_400_000).toISOString() } }] }, overrideAccess: true })
    if (n.totalDocs >= KUNIGA) return 'Bugun guvohnoma bir necha marta yuborildi, u yuqorida turibdi. Kabinetdan ham yuklab olasiz.'
    if (pdf && !(await amaldagilar(chat.id)).some((x) => x.tur === pdf)) return 'Bu guvohnoma endi amal qilmaydi.'
    boshlandi = true
    void yubor(chat, ru, pdf).catch((e) => logError('guvohnoma-sora', e)).finally(() => ketmoqda.delete(chat.id))
    return pdf ? 'PDF tayyorlanmoqda, shu yerga keladi.' : 'Guvohnoma tayyorlanmoqda, shu yerga keladi.'
  } finally {
    if (!boshlandi) ketmoqda.delete(chat.id)
  }
}

/** Navbat kutilganda guvohnoma bekor qilingan yoki boshqa hisobga o‘tgan bo‘lishi mumkin: har fayldan oldin bazadan qayta o‘qiladi */
async function hozirgi(x: Hujjat, chat: number, ru: boolean): Promise<Hujjat | null> {
  const p = await db()
  const collection = ({ azo: 'memberships', rahbar: 'officers', volontyor: 'volunteers' } as const)[x.tur]
  const m = await p.findByID({ collection, id: x.m.id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!m || m.certNo !== x.m.certNo || m.tgChat !== chat || guvohnomaHolati(m, bugunSana()) !== 'haqiqiy') return null
  const c = await p.findByID({ collection: 'tg-chats', id: chat, depth: 0, overrideAccess: true, disableErrors: true })
  if (!c || c.blocked) return null
  const h = { tur: x.tur, m } as Hujjat
  return ru ? ruscha(h) : h
}
/** `faqat` — karta suhbatda turibdi, shu guvohnomaning PDF’lari kerak */
async function yubor(chat: TgChat, ru: boolean, faqat?: Hujjat['tur']): Promise<void> {
  const oxiri = ru ? '-RU' : ''
  let ism = true
  for (const x of (await amaldagilar(chat.id)).filter((y) => !faqat || y.tur === faqat)) {
    const raqam = x.m.certNo
    const chiz = <T>(f: (h: Hujjat) => Promise<T>, yol: 'karta' | 'fon') => navbatda(async () => { const h = await hozirgi(x, chat.id, ru); if (h && ru && !h.ru?.ism) ism = false; return h && f(h) }, yol)
    const amalda = async () => !!(await hozirgi(x, chat.id, false))
    if (!faqat) {
      const rasm = await chiz(kartaJpeg, 'karta')
      if (!rasm || !(await amalda())) continue
      await faylYubor(chat, { data: rasm, nom: `guvohnoma-${raqam}${oxiri}.jpg`, tur: 'image/jpeg', rasm: true }, `Guvohnoma raqami: ${raqam}`)
    }
    const pdf = await chiz(ikkiPdf, 'fon')
    if (!pdf || !(await amalda())) continue
    await faylYubor(chat, { data: pdf.karta, nom: `guvohnoma-${raqam}${oxiri}.pdf`, tur: 'application/pdf' }, 'Karta printeri yoki bosmaxona uchun PDF: 85,6 × 54 mm.')
    if (!(await amalda())) continue
    await faylYubor(chat, { data: pdf.a4, nom: `guvohnoma-${raqam}${oxiri}-A4.pdf`, tur: 'application/pdf' }, 'Oddiy printer uchun A4 varaq. 100% o‘lchamda chop eting, belgilar bo‘yicha qirqib, o‘rtasidan buking.')
  }
  if (ism) return
  const url = `${SITE}/uz/kabinet/guvohnomalarim`
  const t: Tugma = url.startsWith('https://') ? { text: 'Ismni tasdiqlash', web_app: { url } } : { text: 'Ismni tasdiqlash', url }
  await tg('sendMessage', { chat_id: chat.chatId, text: 'Guvohnomada ismingiz kirillcha ham chiqishi uchun uning yozilishini kabinetda bir marta tasdiqlang, keyin guvohnomani qayta oling.', reply_markup: { inline_keyboard: [[t]] } })
}
