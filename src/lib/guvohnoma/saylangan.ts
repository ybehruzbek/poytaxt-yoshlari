import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'

import { amalQilishMuddati, bugunSana } from './muddat'

type Chat = number | { id: number } | null | undefined
const raqam = (c: Chat) => (c && typeof c === 'object' ? c.id : (c ?? null))

/**
 * Ustavning 4.3-bandi: saylanadigan organga saylangan a’zoga yosh chegarasi qo‘llanilmaydi. Shu Telegram hisobida amaldagi
 * yetakchi yoki koordinator guvohnomasi bo‘lsa — vakolati tugaydigan sana, bo‘lmasa null.
 */
export async function saylanganMuddati(chat: Chat): Promise<string | null> {
  const c = raqam(chat)
  if (!c) return null
  const r = await (await drizzle()).execute(sql`SELECT max("cert_valid_until") AS m FROM "officers" WHERE "tg_chat_id" = ${c} AND "status" = 'qabul'
    AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "cert_valid_until" >= ${bugunSana()}`)
  return (r.rows[0]?.m as string | null | undefined) ?? null
}

/** Yetakchi yoki koordinator guvohnomasi berilsa, sanasi o‘zgarsa yoki bekor qilinsa, uning a’zolik muddati ham shunga moslanadi */
export async function azolikMuddatiniMosla(chat: Chat): Promise<void> {
  const c = raqam(chat)
  if (!c) return
  try {
    const db = await drizzle()
    const saylangan = await saylanganMuddati(c)
    const r = await db.execute(sql`SELECT "id", "birth_date" AS t, "cert_valid_until" AS m FROM "memberships" WHERE "tg_chat_id" = ${c} AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "birth_date" IS NOT NULL`)
    for (const x of r.rows) {
      const muddat = amalQilishMuddati(String(x.t), saylangan)
      if (muddat !== x.m) await db.execute(sql`UPDATE "memberships" SET "cert_valid_until" = ${muddat}, "updated_at" = now() WHERE "id" = ${Number(x.id)}`)
    }
  } catch (e) {
    logError('azolik-muddati', e)
  }
}
