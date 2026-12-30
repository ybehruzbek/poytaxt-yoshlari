import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" ADD COLUMN "til" varchar;
  ALTER TABLE "tg_chats" ADD COLUMN "ism_ru" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" DROP COLUMN "til";
  ALTER TABLE "tg_chats" DROP COLUMN "ism_ru";`)
}
