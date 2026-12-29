import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Yetakchi va koordinator guvohnomalari a’zolarnikidan alohida ro‘yxatga o‘tadi: 2026-00296 → Y-2026-0001.
 * Har bir faoliyat turi berilgan tartibida 1 dan sanaladi. A’zolar sanog‘i o‘zgarmaydi, bo‘shagan raqam qayta berilmaydi.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  WITH k(post, harf, asos) AS (VALUES ('yetakchi', 'Y', 20000), ('yonalish', 'YK', 30000), ('fakultet', 'FK', 40000), ('fakyonalish', 'FYK', 50000), ('hududiy', 'HK', 60000)),
  r AS (
    SELECT o."id", k.harf, k.asos, left(o."cert_no", 4)::int AS yil, row_number() OVER (PARTITION BY o."post", left(o."cert_no", 4) ORDER BY o."cert_no") AS n
    FROM "officers" o JOIN k ON k.post = o."post"::text WHERE o."cert_no" ~ '^[0-9]{4}-[0-9]+$'
  ),
  y AS (
    UPDATE "officers" o SET "cert_no" = r.harf || '-' || r.yil || '-' || lpad(r.n::text, 4, '0'), "updated_at" = now()
    FROM r WHERE r."id" = o."id" RETURNING r.asos + r.yil AS kalit, r.n
  )
  INSERT INTO "cert_counters" ("year", "last", "updated_at", "created_at") SELECT kalit, max(n), now(), now() FROM y GROUP BY kalit;`)
}

/** Eski raqamlar saqlanmaydi: qaytarish kerak bo‘lsa, zaxiradan olinadi */
export async function down(): Promise<void> {}
