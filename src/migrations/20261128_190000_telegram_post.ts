import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Saytdan Telegram kanalga yuborish (lib/tg/post.ts): yangilikka tgSend, tgText, tgSentAt, tgMessageId maydonlari.
 * Mavjud yangiliklar uchun tgSend = false — eski yangiliklar kanalga qayta ketmasin; yangilarida sukut bo'yicha true.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "tg_send" boolean DEFAULT true;
  ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "tg_text" varchar;
  ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "tg_sent_at" timestamp(3) with time zone;
  ALTER TABLE "news" ADD COLUMN IF NOT EXISTS "tg_message_id" numeric;
  ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_tg_send" boolean DEFAULT true;
  ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_tg_text" varchar;
  ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_tg_sent_at" timestamp(3) with time zone;
  ALTER TABLE "_news_v" ADD COLUMN IF NOT EXISTS "version_tg_message_id" numeric;
  UPDATE "news" SET "tg_send" = false;
  UPDATE "_news_v" SET "version_tg_send" = false;
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "news" DROP COLUMN IF EXISTS "tg_send";
  ALTER TABLE "news" DROP COLUMN IF EXISTS "tg_text";
  ALTER TABLE "news" DROP COLUMN IF EXISTS "tg_sent_at";
  ALTER TABLE "news" DROP COLUMN IF EXISTS "tg_message_id";
  ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_tg_send";
  ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_tg_text";
  ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_tg_sent_at";
  ALTER TABLE "_news_v" DROP COLUMN IF EXISTS "version_tg_message_id";
  `)
}
