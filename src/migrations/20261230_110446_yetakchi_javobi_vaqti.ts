import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" ADD COLUMN "leader_review_at" timestamp(3) with time zone;`)
  // avvalgi javoblar vaqti: Kengash guruhiga xabar yetakchi javob bergan daqiqada yozilgan. Xabari topilmaganda bo‘sh qoladi
  await db.execute(sql`UPDATE "officers" o SET "leader_review_at" = n."created_at" FROM "tg_notices" n WHERE n."key" = 'rahbar:' || o."id" || ':javob' AND o."leader_review" IS NOT NULL AND o."leader_review_at" IS NULL`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" DROP COLUMN "leader_review_at";`)
}
