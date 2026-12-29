import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { guvohnomaOchir, guvohnomaYubor } from './guvohnoma'
import { drizzle } from './yozish'

/**
 * Yetakchi va koordinatorlar alohida raqam ro‘yxatiga o‘tganda (20261230_020000_rahbar_raqamlari) eski raqamli guvohnoma
 * yuborilgan xabarlar belgilanadi (`by` = “raqam:Y-2026-0001”). Bot yangi guvohnomani yuboradi, eskisini suhbatdan olib tashlaydi.
 * O‘chmay qolgan eski nusxa yangi raqamga bog‘lanadi: guvohnoma keyin bekor qilinsa, u ham topiladi. Belgi olingach, takrorlanmaydi.
 */
export async function raqamAlmashdi(): Promise<void> {
  const d = await drizzle()
  const r = await d.execute(sql`SELECT DISTINCT o."id", o."post"::text AS post, m."chat_id", m."by", substring(m."file_name" from '[0-9]{4}-[0-9]{5,}') AS eski
    FROM "tg_messages" m JOIN "officers" o ON o."cert_no" = substr(m."by", 7) AND o."tg_chat_id" = m."chat_id" WHERE m."by" LIKE 'raqam:%'`)
  for (const x of r.rows as { id: number; post: string; chat_id: number; by: string; eski: string | null }[]) {
    if (!x.eski) continue
    const login = x.post === 'yetakchi' ? ' Kabinetga kirish logini ham endi shu raqam, parolingiz o‘zgarmadi.' : ''
    const ketdi = await guvohnomaYubor(x.id, `Guvohnomangizga yangi raqam berildi: yetakchi va koordinatorlar guvohnomalari endi alohida ro‘yxatda yuritiladi. Eski nusxa o‘rniga shu guvohnomadan foydalaning.${login}`, 'rahbar')
    if (ketdi) await guvohnomaOchir(x.chat_id, x.eski, 'yangilandi')
    await d.execute(sql`UPDATE "tg_messages" SET "file_name" = replace("file_name", ${x.eski}, ${x.by.slice(6)}), "by" = NULL WHERE "chat_id" = ${x.chat_id} AND "by" = ${x.by}`)
  }
}

/** Dizayni o‘zgargan guvohnomalar (20261230_040000_fakyonalish_dizayni): eski ko‘rinishdagisi olib tashlanadi, yangisi bir marta yuboriladi */
export async function dizaynAlmashdi(): Promise<void> {
  const d = await drizzle()
  // belgi avval olinadi: server qayta ishga tushsa ham, takror yuborilmaydi
  const r = await d.execute(sql`WITH b AS (UPDATE "tg_messages" SET "by" = NULL WHERE "by" LIKE 'dizayn:%' RETURNING "chat_id") SELECT DISTINCT o."id", o."cert_no" AS raqam, b."chat_id" FROM b JOIN "officers" o ON o."tg_chat_id" = b."chat_id" AND o."post" = 'fakyonalish' AND o."status" = 'qabul' AND o."cert_revoked_at" IS NULL AND o."cert_no" IS NOT NULL`)
  for (const x of r.rows as { id: number; raqam: string; chat_id: number }[]) {
    await guvohnomaOchir(x.chat_id, x.raqam, 'yangilandi')
    await guvohnomaYubor(x.id, 'Fakultet yo‘nalish koordinatorlari guvohnomasi endi alohida ko‘rinishda. Yangilangan guvohnomangiz shu yerda, raqami va ma’lumotlari o‘zgarmadi.', 'rahbar')
  }
}
