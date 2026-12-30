import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { SITE } from '@/lib/seo'
import { kabinetTugmasi } from '@/lib/yetakchi/suhbat'
import { yoriqnoma } from '@/lib/yetakchi/yoriqnoma'
import type { TgChat } from '@/payload-types'

import { botYoqilgan, tg } from './api'
import { xabarBer } from './guvohnoma'
import { drizzle } from './yozish'

/**
 * Avval bitta yo‘nalishga ikki koordinator tasdiqlansa, bot yetakchidan aniqlik so‘rar edi. 2026-12-30 dan koordinatorlar soni
 * cheklanmaydi: suhbatlarda qolgan eski savollar tugmasi bosilsa, shu haqda yoziladi.
 */
export async function orinTugma(chat: TgChat, msg?: number): Promise<undefined> {
  const text = 'Koordinatorlar soni endi cheklanmagan: bitta yo‘nalishda bir nechta koordinator bo‘lishi mumkin. Aniqlik kiritish shart emas, arizalarni kabinetingizda tasdiqlaysiz.'
  if (msg) await tg('editMessageText', { chat_id: chat.chatId, message_id: msg, text, reply_markup: { inline_keyboard: [[kabinetTugmasi('Koordinatorlar bo‘limini ochish', `${SITE}/uz/yetakchi/koordinatorlar`)]] } }).catch(() => null)
}

/* ---------- Yo‘riqnoma ---------- */

export async function yoriqnomaYubor(chat: number): Promise<void> {
  const l = yoriqnoma(await materialYoqilgan())
  for (const [i, matn] of l.entries()) await xabarBer(chat, matn, i === l.length - 1 ? [kabinetTugmasi('Koordinatorlar bo‘limini ochish', `${SITE}/uz/yetakchi/koordinatorlar`) as never] : [])
}
/** Har bir yetakchiga bir marta: kabinet ochilganda yoki (avval ochilganlarga) taymerdan */
export async function yoriqnomaBer(id: number, chat: number): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`yoriqnoma:${id}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  if (!r.rows.length) return false
  await yoriqnomaYubor(chat)
  return true
}
// kalitlar 30 kundan keyin tozalanadi: bir martalik tarqatish undan oldin butunlay to‘xtaydi
const TUGASH = '2027-01-10T00:00:00+05:00'
export async function yoriqnomaTarqat(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21 || Date.now() > Date.parse(TUGASH)) return 0
  const l = (await (await drizzle()).execute(sql`SELECT o."id", o."tg_chat_id" AS chat FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND c."blocked" IS NOT TRUE
    WHERE o."post" = 'yetakchi' AND o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND o."kabinet_at" IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = 'yoriqnoma:' || o."id") ORDER BY o."id" LIMIT 5`)).rows as { id: number; chat: number }[]
  let n = 0
  for (const o of l) if (await yoriqnomaBer(o.id, o.chat)) n++
  return n
}
