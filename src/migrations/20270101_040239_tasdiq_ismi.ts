import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" ADD COLUMN "tasdiq_ism" jsonb;`)
  // shu paytgacha yetakchi tuzatgan ismlar: Kengash tasdiqlagan asl ko‘rinishi (oxirgi tasdiqdan keyingi birinchi tuzatishning eski qiymati)
  await db.execute(sql`
   WITH e AS (
     SELECT r."id", r."target_id", r."status"::text AS s, d->>'k' AS k, d->>'eski' AS eski FROM "leader_requests" r, jsonb_array_elements(CASE WHEN jsonb_typeof(r."data") = 'array' THEN r."data" ELSE '[]'::jsonb END) d
     WHERE r."kind" IN ('yetakchi', 'koordinator') AND r."status" IN ('bajarildi', 'qabul') AND d->>'k' IN ('lastName', 'firstName')
   ), b AS (
     SELECT DISTINCT ON (e."target_id", e.k) e."target_id", e.k, e.eski FROM e WHERE e.s = 'bajarildi' AND COALESCE(e.eski, '') <> ''
       AND NOT EXISTS (SELECT 1 FROM e q WHERE q."target_id" = e."target_id" AND q.k = e.k AND q.s = 'qabul' AND q."id" > e."id") ORDER BY e."target_id", e.k, e."id"
   ), t AS (SELECT "target_id", jsonb_object_agg(k, eski) AS j FROM b GROUP BY 1)
   UPDATE "officers" o SET "tasdiq_ism" = jsonb_build_object('lastName', o."last_name", 'firstName', o."first_name") || t.j FROM t WHERE t."target_id" = o."id" AND o."cert_no" IS NOT NULL;`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" DROP COLUMN "tasdiq_ism";`)
}
