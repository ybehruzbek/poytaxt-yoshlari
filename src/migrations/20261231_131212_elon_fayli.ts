import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_leader_posts_file_kind" AS ENUM('rasm', 'fayl', 'video');
  ALTER TABLE "tg_chats" ADD COLUMN "yt_fayl" jsonb;
  ALTER TABLE "leader_posts" ADD COLUMN "file_id" varchar;
  ALTER TABLE "leader_posts" ADD COLUMN "file_name" varchar;
  ALTER TABLE "leader_posts" ADD COLUMN "file_kind" "enum_leader_posts_file_kind";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_chats" DROP COLUMN "yt_fayl";
  ALTER TABLE "leader_posts" DROP COLUMN "file_id";
  ALTER TABLE "leader_posts" DROP COLUMN "file_name";
  ALTER TABLE "leader_posts" DROP COLUMN "file_kind";
  DROP TYPE "public"."enum_leader_posts_file_kind";`)
}
