import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

type Drizzle = { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
const baza = (payload: Payload) => (payload.db as unknown as { drizzle: Drizzle }).drizzle

/**
 * Taymer va bot yangilikning faqat o‘z ustunini yozadi. `payload.update` asos qilib eng oxirgi QORALAMANI oladi:
 * e’lon qilingan yangilik saytdan tushib qolishi yoki chala matn saytga chiqishi mumkin edi.
 * Shu qiymat oxirgi versiyaga ham yoziladi — muharrir ochilganda u eski holatni qayta saqlamaydi.
 * `updated_at` o‘zgarmaydi: bu tahrir emas.
 */
export async function otganTadbirlar(payload: Payload): Promise<number> {
  const r = await baza(payload).execute(sql`
    WITH n AS (UPDATE "news" SET "kind" = 'elon' WHERE "kind" = 'tadbir' AND "event_date" < now() RETURNING "id"),
    v AS (UPDATE "_news_v" SET "version_kind" = 'elon' FROM n WHERE "parent_id" = n."id" AND "latest" AND "version_kind" = 'tadbir' AND "version_event_date" < now())
    SELECT "id" FROM n`)
  return r.rows.length
}

/** Kanalga yuborilgani belgisi; `asosiy` — asosiy kanal (test kanali emas), shunda tgId ham yoziladi */
export async function yuborildi(payload: Payload, id: number, post: number, asosiy: boolean): Promise<void> {
  const r = await baza(payload).execute(sql`
    WITH n AS (UPDATE "news" SET "tg_sent_at" = now(), "tg_message_id" = ${post}::numeric, "tg_id" = CASE WHEN ${asosiy}::boolean THEN ${post}::numeric ELSE "tg_id" END WHERE "id" = ${id} RETURNING "id", "tg_sent_at", "tg_id"),
    v AS (UPDATE "_news_v" SET "version_tg_sent_at" = n."tg_sent_at", "version_tg_message_id" = ${post}::numeric, "version_tg_id" = n."tg_id" FROM n WHERE "parent_id" = n."id" AND "latest")
    SELECT "id" FROM n`)
  if (!r.rows.length) throw new Error('yangilik topilmadi')
}
