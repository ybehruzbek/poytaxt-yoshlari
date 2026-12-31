import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE INDEX IF NOT EXISTS "memberships_place_idx" ON "memberships" USING btree ("place");
  CREATE INDEX IF NOT EXISTS "chat_createdAt_idx" ON "tg_messages" USING btree ("chat_id","created_at");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX IF EXISTS "memberships_place_idx";
  DROP INDEX IF EXISTS "chat_createdAt_idx";`)
}
