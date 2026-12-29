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
