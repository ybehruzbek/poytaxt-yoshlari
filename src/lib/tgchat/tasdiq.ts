import 'server-only'

import { createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import type { TgChat, TgLink } from '@/payload-types'

import { botNomi, havolaBoshi, tg } from './api'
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

export async function havolaOch(): Promise<{ token: string; url: string }> {
  const payload = await db()
  // eskirgan havolalar shu yerda tozalanadi
  await payload.delete({ collection: 'tg-links', where: { createdAt: { less_than: new Date(Date.now() - 24 * 3600_000).toISOString() } }, overrideAccess: true })
  const nom = await botNomi()
  const token = randomBytes(24).toString('base64url')
  await payload.create({ collection: 'tg-links', data: { token }, overrideAccess: true })
  return { token, url: `${havolaBoshi()}/${nom}?start=${token}` }
}

const TUGMA = 'Telefon raqamimni yuborish'

/** Raqamni so‘rash: odam pastdagi tugmani bosadi, raqamni Telegramning o‘zi yuboradi */
export const raqamSora = (chat: TgChat, bosh = 'Telegram hisobingizni tasdiqlash uchun telefon raqamingiz kerak.') =>
  tg('sendMessage', {
    chat_id: chat.chatId,
    text: `${bosh}\n\nPastdagi “${TUGMA}” tugmasini bosing. Shundan so‘ng tasdiqlash kodi yuboriladi.`,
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

export async function kodJonat({ id, token }: Pick<TgLink, 'id' | 'token'>, chat: TgChat): Promise<void> {
  const kod = String(randomInt(1_000_000)).padStart(6, '0')
  await (await db()).update({ collection: 'tg-links', id, data: { chat: chat.id, codeHash: xesh(token, kod), codeAt: new Date().toISOString() }, overrideAccess: true })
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
  const kim = c?.username ? `@${c.username}` : (c?.name ?? 'Telegram')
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
export async function tasdiqlangan(token: string): Promise<{ chat: TgChat; ishlat: () => Promise<boolean>; qaytar: () => Promise<unknown> } | null> {
  const l = await topish(token)
  if (!l?.verifiedAt || !l.chat || typeof l.chat !== 'object') return null
  const { chat, id, verifiedAt } = l
  return {
    chat,
    ishlat: async () => (await (await drizzle()).execute(sql`DELETE FROM "tg_links" WHERE "id" = ${id} RETURNING "id"`)).rows.length > 0,
    qaytar: async () => (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, verifiedAt }, overrideAccess: true }).catch(() => null),
  }
}
