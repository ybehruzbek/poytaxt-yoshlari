import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { rateLimited } from '@/lib/rate-limit'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { str } from './guard'

/** Hisob egasi va joriy paroli tekshiriladi. Tekshiruv uchun ochilgan qo‘shimcha sessiya darhol o‘chiriladi */
export async function egasi(parol: unknown): Promise<{ id: number; tgId: string | null } | string> {
  const user = await getUser()
  if (!user) return 'Qayta kiring.'
  if (await telegramSessiya()) return 'Bu sozlamani o‘zgartirish uchun panelga brauzerda parol bilan kiring.'
  if (rateLimited(String(user.id), 'xodim-parol')) return 'Urinishlar soni ko‘p. 10 daqiqadan keyin qayta urinib ko‘ring.'
  try {
    const r = await (await getPayloadClient()).login({ collection: 'users', data: { email: user.email, password: str(parol, 200) } })
    const sid = r.token ? (JSON.parse(Buffer.from(r.token.split('.')[1], 'base64url').toString()) as { sid?: string }).sid : undefined
    if (sid) await (await drizzle()).execute(sql`DELETE FROM "users_sessions" WHERE "id" = ${sid}`)
  } catch {
    return 'Joriy parol noto‘g‘ri.'
  }
  return { id: user.id, tgId: user.tgId ?? null }
}
