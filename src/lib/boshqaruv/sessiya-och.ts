import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { getFieldsToSign, jwtSign } from 'payload'

import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient } from './auth'

/**
 * Parolsiz bosqichdan keyin (bot ichida yoki kirish kodi bilan) panel sessiyasini ochadi. Telegram shu orada uzilgan bo‘lsa, `null`.
 * Sessiya raqami kirish turini bildiradi: `BOT_SESSIYA` bilan boshlansa, sozlamalar yopiq.
 */
export async function sessiyaOch(id: number, tgId: string, sid: string): Promise<{ nom: string; token: string; soniya: number } | null> {
  const payload = await getPayloadClient()
  const { config } = payload.collections.users
  const user = (await payload.db.findOne({ collection: 'users', where: { id: { equals: id } } })) as unknown as { email: string } | null
  if (!user) return null
  const soniya = config.auth.tokenExpiration
  const tugash = new Date(Date.now() + soniya * 1000).toISOString()
  const r = await (await drizzle()).execute(sql`INSERT INTO "users_sessions" ("_order", "_parent_id", "id", "created_at", "expires_at")
    SELECT COALESCE((SELECT max("_order") FROM "users_sessions" WHERE "_parent_id" = u."id"), 0) + 1, u."id", ${sid}, now(), ${tugash} FROM "users" u WHERE u."id" = ${id} AND u."tg_id" = ${tgId} RETURNING "id"`)
  if (!r.rows.length) return null
  const { token } = await jwtSign({ fieldsToSign: getFieldsToSign({ collectionConfig: config, email: user.email, sid, user: user as never }), secret: payload.secret, tokenExpiration: soniya })
  return { nom: `${payload.config.cookiePrefix}-token`, token, soniya }
}
