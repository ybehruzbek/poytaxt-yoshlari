import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" ADD COLUMN "phone" varchar;
  CREATE INDEX "tg_chats_phone_idx" ON "tg_chats" USING btree ("phone");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "tg_chats_phone_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "phone";`)
}
