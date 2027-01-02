import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "membership_photos" ADD COLUMN "korildi" timestamp(3) with time zone;
  CREATE INDEX "membership_photos_korildi_idx" ON "membership_photos" USING btree ("korildi");`)
  // 2027-01-01 kechqurun hamma surat ko‘rib chiqilgan: navbatga faqat undan keyin yuklanganlari tushadi
  await db.execute(sql`UPDATE "membership_photos" SET "korildi" = "created_at" WHERE "created_at" < '2027-01-01 18:00:00+05'`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "membership_photos_korildi_idx";
  ALTER TABLE "membership_photos" DROP COLUMN "korildi";`)
}
