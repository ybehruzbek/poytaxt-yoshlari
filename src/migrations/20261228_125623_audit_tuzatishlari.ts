import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" ADD COLUMN "kabinet_yopiq" varchar;
  ALTER TABLE "users" ADD COLUMN "tg_id" varchar;
  ALTER TABLE "users" ADD COLUMN "tg_name" varchar;
  ALTER TABLE "users" ADD COLUMN "tg_sid" varchar;
  ALTER TABLE "users" ADD COLUMN "tg_at" timestamp(3) with time zone;
  ALTER TABLE "users" ADD COLUMN "tg_xabar" boolean DEFAULT true;
  CREATE UNIQUE INDEX "users_tg_id_idx" ON "users" USING btree ("tg_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "users_tg_id_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "kabinet_yopiq";
  ALTER TABLE "users" DROP COLUMN "tg_id";
  ALTER TABLE "users" DROP COLUMN "tg_name";
  ALTER TABLE "users" DROP COLUMN "tg_sid";
  ALTER TABLE "users" DROP COLUMN "tg_at";
  ALTER TABLE "users" DROP COLUMN "tg_xabar";`)
}
