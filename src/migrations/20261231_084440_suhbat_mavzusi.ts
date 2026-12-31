import { mavzuTop } from '@/lib/mavzu'
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" ADD COLUMN "mavzu" varchar;
  ALTER TABLE "tg_chats" ADD COLUMN "mavzu_qol" boolean DEFAULT false;
  ALTER TABLE "tg_chats" ADD COLUMN "mavzu_at" timestamp(3) with time zone;
  CREATE INDEX "tg_chats_mavzu_idx" ON "tg_chats" USING btree ("mavzu");`)
  // hozirgi suhbatlarga mavzu odamning oxirgi savolidan qo‘yiladi
  const r = await db.execute(sql`SELECT DISTINCT ON ("chat_id") "chat_id" AS id, "text" AS matn, "file_kind"::text AS fayl, "created_at" AS vaqt FROM "tg_messages" WHERE "dir" = 'in' AND COALESCE("text", '') !~ '^/' ORDER BY "chat_id", "id" DESC`)
  const l = (r.rows as { id: number; matn: string | null; fayl: string | null; vaqt: string | Date }[]).map((x) => ({ id: x.id, m: mavzuTop(x.matn ?? '', x.fayl), v: new Date(x.vaqt).toISOString() }))
  if (l.length) await db.execute(sql`UPDATE "tg_chats" c SET "mavzu" = j.m, "mavzu_at" = j.v FROM json_to_recordset(${JSON.stringify(l)}::json) AS j(id int, m text, v timestamptz) WHERE c."id" = j.id`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   DROP INDEX "tg_chats_mavzu_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "mavzu";
  ALTER TABLE "tg_chats" DROP COLUMN "mavzu_qol";
  ALTER TABLE "tg_chats" DROP COLUMN "mavzu_at";`)
}
