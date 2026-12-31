import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" ADD COLUMN "surat_rad" numeric DEFAULT 0;
  ALTER TABLE "tg_chats" ADD COLUMN "surat_urin" numeric DEFAULT 0;
  ALTER TABLE "tg_chats" ADD COLUMN "surat_yopiq" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" DROP COLUMN "surat_rad";
  ALTER TABLE "tg_chats" DROP COLUMN "surat_urin";
  ALTER TABLE "tg_chats" DROP COLUMN "surat_yopiq";`)
}
