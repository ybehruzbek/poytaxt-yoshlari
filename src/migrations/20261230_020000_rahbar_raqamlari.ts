import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Yetakchi va koordinator guvohnomalari a’zolarnikidan alohida ro‘yxatga o‘tadi: 2026-00296 → Y-2026-0001.
 * Telegramga yuborilgan eski nusxalar belgilanadi, bot ularni yangisiga almashtiradi (lib/tgchat/raqam-almashdi.ts).
 * Har bir faoliyat turi berilgan tartibida 1 dan sanaladi. A’zolar sanog‘i o‘zgarmaydi, bo‘shagan raqam qayta berilmaydi.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  WITH k(post, harf, asos) AS (VALUES ('yetakchi', 'Y', 20000), ('yonalish', 'YK', 30000), ('fakultet', 'FK', 40000), ('fakyonalish', 'FYK', 50000), ('hududiy', 'HK', 60000)),
  r AS (
    SELECT o."id", o."cert_no" AS eski, k.harf, k.asos, left(o."cert_no", 4)::int AS yil, row_number() OVER (PARTITION BY o."post", left(o."cert_no", 4) ORDER BY o."cert_no") + COALESCE(c."last", 0)::int AS n
    FROM "officers" o JOIN k ON k.post = o."post"::text
    LEFT JOIN "cert_counters" c ON c."year" = k.asos + (CASE WHEN o."cert_no" ~ '^[0-9]{4}-' THEN left(o."cert_no", 4)::int END)
    WHERE o."cert_no" ~ '^[0-9]{4}-[0-9]+$'
  ),
  y AS (
    UPDATE "officers" o SET "cert_no" = r.harf || '-' || r.yil || '-' || lpad(r.n::text, 4, '0'), "updated_at" = now()
    FROM r WHERE r."id" = o."id" RETURNING r.asos + r.yil AS kalit, r.n, r.eski, o."cert_no" AS yangi, o."tg_chat_id" AS suhbat
  ),
  t AS (
    UPDATE "tg_messages" m SET "by" = 'raqam:' || y.yangi FROM y
    WHERE m."chat_id" = y.suhbat AND m."dir" = 'out' AND m."file_name" IN ('guvohnoma-' || y.eski || '.jpg', 'guvohnoma-' || y.eski || '.pdf', 'guvohnoma-' || y.eski || '-A4.pdf', 'stories-' || y.eski || '.jpg')
  )
  INSERT INTO "cert_counters" ("year", "last", "updated_at", "created_at") SELECT kalit, max(n), now(), now() FROM y GROUP BY kalit
  ON CONFLICT ("year") DO UPDATE SET "last" = excluded."last", "updated_at" = now();`)
}

/** Eski raqamlar saqlanmaydi: qaytarish kerak bo‘lsa, zaxiradan olinadi */
export async function down(): Promise<void> {}
