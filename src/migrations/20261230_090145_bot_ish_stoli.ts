import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_notices" ADD COLUMN "chat" varchar;
  ALTER TABLE "tg_notices" ADD COLUMN "msg" numeric;
  ALTER TABLE "tg_notices" ADD COLUMN "matn" varchar;
  ALTER TABLE "users" ADD COLUMN "tg_stol" jsonb;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_notices" DROP COLUMN "chat";
  ALTER TABLE "tg_notices" DROP COLUMN "msg";
  ALTER TABLE "tg_notices" DROP COLUMN "matn";
  ALTER TABLE "users" DROP COLUMN "tg_stol";`)
}
