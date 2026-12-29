import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Koordinatorning yoshlar kengashi sahifasidagi ijodiy surati: guvohnomadagi suratdan alohida */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "officers" ADD COLUMN "page_photo_id" integer;
  ALTER TABLE "officers" ADD CONSTRAINT "officers_page_photo_id_membership_photos_id_fk" FOREIGN KEY ("page_photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "officers_page_photo_idx" ON "officers" USING btree ("page_photo_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`ALTER TABLE "officers" DROP COLUMN "page_photo_id";`)
}
