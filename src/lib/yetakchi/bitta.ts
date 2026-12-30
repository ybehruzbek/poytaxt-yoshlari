import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { type Lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { drizzle, type Tx } from '@/lib/tgchat/yozish'

/**
 * Bitta odam (bitta Telegram hisobi va telefon raqami) bir vaqtda faqat bitta koordinatorlikda bo‘ladi: bosh koordinator,
 * fakultet yoki universitet yo‘nalishi koordinatori (foydalanuvchi qarori, 2026-12-30). A’zolik guvohnomasi bunga xalal bermaydi.
 * O‘rni o‘zgarsa, yangi ariza emas, yetakchi amaldagi guvohnomani tahrirlaydi.
 */
export const koordinatormi = (post: string) => YETAKCHI_KORADI.includes(post as Lavozim)

export type Bor = { id: number; name: string; post: string; unit: string; place: string; certNo: string | null; /** Telegram hisobi ham bir xil: telefonning o‘zi mos kelsa, ma’lumot faqat umumiy aytiladi */ ozi: boolean }
type Kim = { chat: number | null; phone: string | null; bundan?: number }

/** `kun` — guvohnoma shu kunda ham amalda bo‘lishi kerak: muddati tugashiga oz qolgan bo‘lsa, yangi ariza qabul qilinadi */
export async function koordinatorligi(k: Kim, tur: 'amalda' | 'kutmoqda', { tx, kun = bugunSana() }: { tx?: Pick<Tx, 'execute'>; kun?: string } = {}): Promise<Bor | null> {
  if (!k.chat && !k.phone) return null
  const r = await (tx ?? (await drizzle())).execute(sql`SELECT "id", "name", "post"::text AS post, COALESCE("unit", '') AS unit, "place", "cert_no", COALESCE("tg_chat_id" = ${k.chat}::int, false) AS ozi FROM "officers"
    WHERE "post"::text IN (${sql.join(YETAKCHI_KORADI.map((p) => sql`${p}`), sql`, `)}) AND "id" <> ${k.bundan ?? 0} AND ("tg_chat_id" = ${k.chat}::int OR "phone" = ${k.phone}::text)
      AND ${tur === 'amalda' ? sql`"status" = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${kun})` : sql`"status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL`}
    ORDER BY ozi DESC, "id" DESC LIMIT 1`)
  const x = r.rows[0]
  return x ? { id: Number(x.id), name: String(x.name), post: String(x.post), unit: String(x.unit), place: String(x.place), certNo: x.cert_no ? String(x.cert_no) : null, ozi: !!x.ozi } : null
}
