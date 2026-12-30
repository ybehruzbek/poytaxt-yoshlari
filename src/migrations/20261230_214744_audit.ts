import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

/** Indekslar: ariza kelganda takrorni qidirish, panel sonlari va statistika butun jadvalni o‘qib chiqmasin */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "meets" ADD COLUMN "sabab" varchar;
   CREATE INDEX IF NOT EXISTS "memberships_birth_date_idx" ON "memberships" ("birth_date") WHERE "cert_no" IS NOT NULL;
   CREATE INDEX IF NOT EXISTS "memberships_phone_idx" ON "memberships" ("phone") WHERE "cert_no" IS NOT NULL;
   CREATE INDEX IF NOT EXISTS "memberships_place_idx" ON "memberships" ("place");
   CREATE INDEX IF NOT EXISTS "memberships_cert_issued_at_idx" ON "memberships" ("cert_issued_at");
   CREATE INDEX IF NOT EXISTS "memberships_tekshir_idx" ON "memberships" ("created_at") WHERE "status" = 'tekshir';
   CREATE INDEX IF NOT EXISTS "officers_status_post_idx" ON "officers" ("status", "post");
   CREATE INDEX IF NOT EXISTS "appeals_status_idx" ON "appeals" ("status");
   CREATE INDEX IF NOT EXISTS "membership_photos_izsiz_idx" ON "membership_photos" ("id") WHERE "iz" IS NULL;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "meets" DROP COLUMN "sabab";
   DROP INDEX IF EXISTS "memberships_birth_date_idx";
   DROP INDEX IF EXISTS "memberships_phone_idx";
   DROP INDEX IF EXISTS "memberships_place_idx";
   DROP INDEX IF EXISTS "memberships_cert_issued_at_idx";
   DROP INDEX IF EXISTS "memberships_tekshir_idx";
   DROP INDEX IF EXISTS "officers_status_post_idx";
   DROP INDEX IF EXISTS "appeals_status_idx";
   DROP INDEX IF EXISTS "membership_photos_izsiz_idx";`)
}
