import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'

import { amalQilishMuddati, bugunSana } from './muddat'
import { birOdam, oxshashOdam } from './shaxs-kaliti'

type Chat = number | { id: number } | null | undefined
type Kim = { lastName?: string | null; firstName?: string | null }
const raqam = (c: Chat) => (c && typeof c === 'object' ? c.id : (c ?? null))

/**
 * Ustavning 4.3-bandi: saylanadigan organga saylangan a’zoga yosh chegarasi qo‘llanilmaydi. Shu Telegram hisobida amaldagi
 * yetakchi yoki koordinator guvohnomasi bo‘lsa — vakolati tugaydigan sana, bo‘lmasa null.
 */
export async function saylanganMuddati(chat: Chat, kim: Kim): Promise<string | null> {
  const c = raqam(chat)
  if (!c) return null
  const r = await (await drizzle()).execute(sql`SELECT "cert_valid_until" AS m, "last_name" AS f, "first_name" AS i FROM "officers" WHERE "tg_chat_id" = ${c} AND "status" = 'qabul'
    AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "cert_valid_until" >= ${bugunSana()}`)
  // imtiyoz odamniki, hisobniki emas: yetakchining Telegrami orqali boshqa odam foydalana olmaydi
  // Yetakchi arizasida tug‘ilgan sana yo‘q, shuning uchun faqat ism solishtiriladi (bir-ikki harf farqiga yo‘l qo‘yiladi)
  const shaxs = (lastName: unknown, firstName: unknown) => ({ lastName: String(lastName ?? ''), firstName: String(firstName ?? ''), birthDate: '-' })
  const men = shaxs(kim.lastName, kim.firstName)
  const oziniki = r.rows.filter((x) => birOdam(shaxs(x.f, x.i), men) || oxshashOdam(shaxs(x.f, x.i), men))
  return oziniki.map((x) => String(x.m)).sort().at(-1) ?? null
}

/** Yetakchi yoki koordinator guvohnomasi berilsa, sanasi o‘zgarsa yoki bekor qilinsa, uning a’zolik muddati ham shunga moslanadi (bekor qilingan a’zolikniki ham: keyin tiklansa, eski muddat qolmaydi) */
export async function azolikMuddatiniMosla(chat: Chat): Promise<void> {
  const c = raqam(chat)
  if (!c) return
  try {
    const db = await drizzle()
    const r = await db.execute(sql`SELECT "id", "birth_date" AS t, "cert_valid_until" AS m, "last_name" AS f, "first_name" AS i FROM "memberships" WHERE "tg_chat_id" = ${c} AND "cert_no" IS NOT NULL AND "birth_date" IS NOT NULL`)
    for (const x of r.rows) {
      const muddat = amalQilishMuddati(String(x.t), await saylanganMuddati(c, { lastName: String(x.f ?? ''), firstName: String(x.i ?? '') }))
      if (muddat !== x.m) await db.execute(sql`UPDATE "memberships" SET "cert_valid_until" = ${muddat}, "updated_at" = now() WHERE "id" = ${Number(x.id)}`)
    }
  } catch (e) {
    logError('azolik-muddati', e)
  }
}
