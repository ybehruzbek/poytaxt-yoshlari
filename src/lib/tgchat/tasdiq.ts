import 'server-only'

import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import type { TgChat, TgLink } from '@/payload-types'

import { SITE } from '@/lib/seo'

import { botNomi, havolaBoshi, tg } from './api'
import { isShakl, type Shakl, SHAKLLAR } from './sahifa'
import type { Tugma } from './stori'
import { db, drizzle } from './yozish'

/**
 * Telegram hisobini tasdiqlash. Bot birinchi bo‘lib yoza olmaydi, shuning uchun:
 *   1) sayt bir martalik havola beradi (t.me/bot?start=…), odam botda “Start” bosadi;
 *   2) raqami hali ma’lum bo‘lmasa, bot uni tugma orqali so‘raydi (Telegram hisobining o‘z raqami);
 *   3) bot 6 xonali kod yuboradi, odam uni saytga yozadi;
 *   4) to‘g‘ri bo‘lsa, ariza shu suhbatga (raqam va username bilan) bog‘lanadi.
 */
const KOD_MUDDATI = 10 * 60_000
const HAVOLA_MUDDATI = 60 * 60_000
const URINISH = 5
const TOKEN = /^[\w-]{32}$/

const xesh = (token: string, kod: string) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`tg-kod:${token}:${kod}`).digest('hex')
const teng = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

const topish = async (token: string) => {
  if (!TOKEN.test(token)) return null
  const r = await (await db()).find({ collection: 'tg-links', where: { token: { equals: token } }, limit: 1, depth: 1, pagination: false, overrideAccess: true })
  const l = r.docs[0]
  return l && Date.now() - new Date(l.createdAt).getTime() < HAVOLA_MUDDATI ? l : null
}

export async function havolaOch(sahifa?: Shakl): Promise<{ token: string; url: string }> {
  const payload = await db()
  // eskirgan havolalar shu yerda tozalanadi
  await payload.delete({ collection: 'tg-links', where: { createdAt: { less_than: new Date(Date.now() - 24 * 3600_000).toISOString() } }, overrideAccess: true })
  const nom = await botNomi()
  const token = randomBytes(24).toString('base64url')
  await payload.create({ collection: 'tg-links', data: { token, ...(sahifa && { sahifa }) }, overrideAccess: true })
  return { token, url: `${havolaBoshi()}/${nom}?start=${token}` }
}

/**
 * Ariza shaklini Telegram tasdig‘i bilan ochadigan tugma. Kalit faqat shu odamning o‘z suhbatiga boradi, 1 soat amal qiladi va
 * bir marta ishlaydi. Saytdagi boshlangan havola emas, yangisi beriladi: uni boshqa brauzerda ochgan odam tasdiqni ololmaydi.
 */
export async function arizaTugmasi(chat: TgChat, sahifa: string): Promise<Tugma> {
  const s = isShakl(sahifa) ? sahifa : 'azo'
  const token = randomBytes(24).toString('base64url')
  await (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, sahifa: s, verifiedAt: new Date().toISOString() }, overrideAccess: true })
  return { text: SHAKLLAR[s].t, url: `${SITE}/uz${SHAKLLAR[s].yol}#tg=${token}` }
}

/** Telegram ichida tanilgan odam uchun tayyor tasdiq: kod yuborilmaydi */
export async function ilovaKaliti(chat: TgChat, sahifa: Shakl): Promise<{ token: string; kim: string }> {
  const token = randomBytes(24).toString('base64url')
  await (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, sahifa, verifiedAt: new Date().toISOString() }, overrideAccess: true })
  return { token, kim: kimi(chat) }
}

/** Shu Telegram hisobi bilan a’zolik arizasi berilganmi (rad etilgani hisobga olinmaydi) */
export const azomi = async (chat: number) =>
  (await (await db()).count({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat } }, { status: { not_equals: 'rad' } }, { certRevokedAt: { exists: false } }] }, overrideAccess: true })).totalDocs > 0

/** Kalitning holati: tasdiqlangan bo‘lsa — kimniki, kod kutilayotgan bo‘lsa — ochiq. Eskirgan yoki ishlatilgan bo‘lsa — null */
export async function kalitHolati(token: string): Promise<{ kim: string; tel: string } | { ochiq: true } | null> {
  const l = await topish(token)
  if (!l?.sahifa) return null
  if (!l.verifiedAt) return { ochiq: true }
  return l.chat && typeof l.chat === 'object' ? { kim: kimi(l.chat), tel: (l.chat.phone ?? '').slice(-2) } : null
}
const kimi = (c: TgChat | null) => (c?.username ? `@${c.username}` : (c?.name ?? 'Telegram'))

const TUGMA = 'Telefon raqamimni yuborish'

/** Raqamni so‘rash: odam pastdagi tugmani bosadi, raqamni Telegramning o‘zi yuboradi */
export const raqamSora = (chat: TgChat, bosh = 'Telegram hisobingizni tasdiqlash uchun telefon raqamingiz kerak.', oxiri = 'Shundan so‘ng tasdiqlash kodi yuboriladi.') =>
  tg('sendMessage', {
    chat_id: chat.chatId,
    text: `${bosh}\n\nPastdagi “${TUGMA}” tugmasini bosing. ${oxiri}`,
    reply_markup: { keyboard: [[{ text: TUGMA, request_contact: true }]], resize_keyboard: true, one_time_keyboard: true },
  })

/** Odam “Start” bosgan, lekin hali tasdiqlanmagan oxirgi havola */
export async function kutayotgan(chat: number): Promise<TgLink | null> {
  const r = await (await db()).find({
    collection: 'tg-links',
    where: { and: [{ chat: { equals: chat } }, { verifiedAt: { exists: false } }, { createdAt: { greater_than: new Date(Date.now() - HAVOLA_MUDDATI).toISOString() } }] },
    sort: '-updatedAt',
    limit: 1,
    depth: 0,
    pagination: false,
    overrideAccess: true,
  })
  return r.docs[0] ?? null
}

/** Odam havola orqali “Start” bosdi: suhbat havolaga bog‘lanadi, raqam ma’lum bo‘lsa — kod yuboriladi, bo‘lmasa — raqam so‘raladi */
export async function kodYubor(token: string, chat: TgChat): Promise<boolean> {
  const l = await topish(token)
  if (!l || l.verifiedAt) return false
  // havolani boshqa odam ocholmaydi: birinchi “Start” bosgan hisobga biriktiriladi
  const ega = typeof l.chat === 'object' ? l.chat?.id : l.chat
  if (ega && ega !== chat.id) return false
  if (!chat.phone) {
    await (await db()).update({ collection: 'tg-links', id: l.id, data: { chat: chat.id }, overrideAccess: true })
    await raqamSora(chat)
    return true
  }
  await kodJonat(l, chat)
  return true
}

/** Havola shu odam tomonidan tasdiqlab bo‘linganmi */
export async function tasdiqlanganmi(token: string, chat: TgChat): Promise<boolean> {
  const l = await topish(token)
  return !!l?.verifiedAt && (typeof l.chat === 'object' ? l.chat?.id : l.chat) === chat.id
}

/** `klaviatura` — raqam hozir tugma orqali kelgan: u pastdan olib tashlanadi */
export async function kodJonat({ id, token, sahifa }: Pick<TgLink, 'id' | 'token' | 'sahifa'>, chat: TgChat, klaviatura = false): Promise<void> {
  const kod = String(randomInt(1_000_000)).padStart(6, '0')
  await (await db()).update({ collection: 'tg-links', id, data: { chat: chat.id, codeHash: xesh(token, kod), codeAt: new Date().toISOString() }, overrideAccess: true })
  if (sahifa) {
    if (klaviatura) await tg('sendMessage', { chat_id: chat.chatId, text: 'Telefon raqamingiz qabul qilindi.', reply_markup: { remove_keyboard: true } })
    await tg('sendMessage', {
      chat_id: chat.chatId,
      parse_mode: 'HTML',
      text: `Tasdiqlash kodi: <code>${kod}</code>\n\nKodni yoshkent.uz saytidagi ochiq sahifaga kiriting, u 10 daqiqa amal qiladi.\n\nSahifa yopilib qolgan bo‘lsa, pastdagi tugmani bosing: ariza tasdiqlangan holda ochiladi, kod so‘ralmaydi. Kodni ham, tugmani ham boshqalarga yubormang.`,
      reply_markup: { inline_keyboard: [[await arizaTugmasi(chat, sahifa)]] },
    })
    return
  }
  await tg('sendMessage', {
    chat_id: chat.chatId,
    parse_mode: 'HTML',
    text: `Tasdiqlash kodi: <code>${kod}</code>\n\nKodni yoshkent.uz saytidagi shaklga kiriting. U 10 daqiqa amal qiladi. Agar saytda ariza to‘ldirmayotgan bo‘lsangiz, kodni hech kimga bermang.`,
    reply_markup: { remove_keyboard: true },
  })
}

export type TasdiqJavob = { ok: true; kim: string } | { ok: false; xato: string }

export async function kodTekshir(token: string, kod: string): Promise<TasdiqJavob> {
  const l = await topish(token)
  if (!l) return { ok: false, xato: 'Tasdiqlash muddati tugagan. Iltimos, qaytadan boshlang.' }
  const c = l.chat && typeof l.chat === 'object' ? l.chat : null
  const kim = kimi(c)
  if (l.verifiedAt) return { ok: true, kim }
  if (!c) return { ok: false, xato: 'Avval botda “Start” tugmasini bosing.' }
  if (!l.codeHash || !l.codeAt) return { ok: false, xato: `Avval botda “${TUGMA}” tugmasini bosing.` }
  if (Date.now() - new Date(l.codeAt).getTime() > KOD_MUDDATI) return { ok: false, xato: 'Kodning muddati tugagan. “Botni ochish” tugmasini qayta bosing, yangi kod keladi.' }
  // urinish kodni solishtirishdan OLDIN va bitta amal bilan sanaladi: bir vaqtda yuborilgan so‘rovlar chegarani chetlab o‘tolmaydi
  const u = await (await drizzle()).execute(
    sql`UPDATE "tg_links" SET "attempts" = COALESCE("attempts", 0) + 1 WHERE "id" = ${l.id} AND COALESCE("attempts", 0) < ${URINISH} RETURNING "id"`,
  )
  if (!u.rows.length) return { ok: false, xato: 'Urinishlar soni tugadi. Iltimos, qaytadan boshlang.' }
  if (!/^\d{6}$/.test(kod) || !teng(xesh(token, kod), l.codeHash)) return { ok: false, xato: 'Kod noto‘g‘ri. Botdan kelgan 6 xonali kodni kiriting.' }
  await (await db()).update({ collection: 'tg-links', id: l.id, data: { verifiedAt: new Date().toISOString() }, overrideAccess: true })
  return { ok: true, kim }
}

/**
 * Shakl yuborilganda: tasdiqlangan suhbat. Havola bir marta ishlaydi: `ishlat` uni bitta amal bilan o‘chiradi va faqat
 * birinchi so‘rovga `true` qaytaradi. Ariza saqlanmay qolsa, `qaytar` havolani tiklaydi — odam qayta tasdiqlamaydi.
 */
/** `shakl` — ariza va murojaat shakllari. Ular uchun berilgan kalit kabinetga kirish, surat yoki ma’lumot almashtirishda qabul qilinmaydi */
export async function tasdiqlangan(token: string, shakl = false): Promise<{ chat: TgChat; ishlat: () => Promise<boolean>; qaytar: () => Promise<unknown> } | null> {
  const l = await topish(token)
  if (!l?.verifiedAt || !l.chat || typeof l.chat !== 'object') return null
  if (l.sahifa && !shakl) return null
  const { chat, id, verifiedAt, sahifa } = l
  return {
    chat,
    ishlat: async () => (await (await drizzle()).execute(sql`DELETE FROM "tg_links" WHERE "id" = ${id} RETURNING "id"`)).rows.length > 0,
    qaytar: async () => (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, verifiedAt, sahifa }, overrideAccess: true }).catch(() => null),
  }
}
