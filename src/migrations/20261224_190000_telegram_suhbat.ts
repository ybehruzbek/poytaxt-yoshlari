import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Telegram bot orqali tasdiqlash va yozishmalar: yangi jadvallar, ariza va murojaatga suhbat havolasi */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_tg_messages_dir" AS ENUM('in', 'out', 'tizim');
  CREATE TYPE "public"."enum_tg_messages_file_kind" AS ENUM('rasm', 'fayl', 'ovoz', 'video');
  CREATE TABLE "tg_chats" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"chat_id" varchar NOT NULL,
  	"username" varchar,
  	"name" varchar,
  	"blocked" boolean DEFAULT false,
  	"closed" boolean DEFAULT false,
  	"unread" numeric DEFAULT 0,
  	"last_text" varchar,
  	"last_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tg_messages" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"chat_id" integer NOT NULL,
  	"dir" "enum_tg_messages_dir" NOT NULL,
  	"text" varchar,
  	"file_id" varchar,
  	"file_name" varchar,
  	"file_kind" "enum_tg_messages_file_kind",
  	"by" varchar,
  	"key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tg_links" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"token" varchar NOT NULL,
  	"chat_id" integer,
  	"code_hash" varchar,
  	"code_at" timestamp(3) with time zone,
  	"attempts" numeric DEFAULT 0,
  	"verified_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "tg_replies" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"text" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "appeals" ADD COLUMN "tg_chat_id" integer;
  ALTER TABLE "memberships" ADD COLUMN "tg_chat_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_chats_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_messages_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_links_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_replies_id" integer;
  ALTER TABLE "tg_messages" ADD CONSTRAINT "tg_messages_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "tg_links" ADD CONSTRAINT "tg_links_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "tg_chats_chat_id_idx" ON "tg_chats" USING btree ("chat_id");
  CREATE INDEX "tg_chats_username_idx" ON "tg_chats" USING btree ("username");
  CREATE INDEX "tg_chats_unread_idx" ON "tg_chats" USING btree ("unread");
  CREATE INDEX "tg_chats_last_at_idx" ON "tg_chats" USING btree ("last_at");
  CREATE INDEX "tg_chats_updated_at_idx" ON "tg_chats" USING btree ("updated_at");
  CREATE INDEX "tg_chats_created_at_idx" ON "tg_chats" USING btree ("created_at");
  CREATE INDEX "tg_messages_chat_idx" ON "tg_messages" USING btree ("chat_id");
  CREATE UNIQUE INDEX "tg_messages_key_idx" ON "tg_messages" USING btree ("key");
  CREATE INDEX "tg_messages_updated_at_idx" ON "tg_messages" USING btree ("updated_at");
  CREATE INDEX "tg_messages_created_at_idx" ON "tg_messages" USING btree ("created_at");
  CREATE UNIQUE INDEX "tg_links_token_idx" ON "tg_links" USING btree ("token");
  CREATE INDEX "tg_links_chat_idx" ON "tg_links" USING btree ("chat_id");
  CREATE INDEX "tg_links_updated_at_idx" ON "tg_links" USING btree ("updated_at");
  CREATE INDEX "tg_links_created_at_idx" ON "tg_links" USING btree ("created_at");
  CREATE INDEX "tg_replies_updated_at_idx" ON "tg_replies" USING btree ("updated_at");
  CREATE INDEX "tg_replies_created_at_idx" ON "tg_replies" USING btree ("created_at");
  ALTER TABLE "appeals" ADD CONSTRAINT "appeals_tg_chat_id_tg_chats_id_fk" FOREIGN KEY ("tg_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_tg_chat_id_tg_chats_id_fk" FOREIGN KEY ("tg_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_chats_fk" FOREIGN KEY ("tg_chats_id") REFERENCES "public"."tg_chats"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_messages_fk" FOREIGN KEY ("tg_messages_id") REFERENCES "public"."tg_messages"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_links_fk" FOREIGN KEY ("tg_links_id") REFERENCES "public"."tg_links"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_replies_fk" FOREIGN KEY ("tg_replies_id") REFERENCES "public"."tg_replies"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "appeals_tg_chat_idx" ON "appeals" USING btree ("tg_chat_id");
  CREATE INDEX "memberships_tg_chat_idx" ON "memberships" USING btree ("tg_chat_id");
  CREATE INDEX "payload_locked_documents_rels_tg_chats_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_chats_id");
  CREATE INDEX "payload_locked_documents_rels_tg_messages_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_messages_id");
  CREATE INDEX "payload_locked_documents_rels_tg_links_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_links_id");
  CREATE INDEX "payload_locked_documents_rels_tg_replies_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_replies_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tg_messages_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tg_links_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tg_replies_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "tg_chats_id";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "tg_chat_id";
  ALTER TABLE "appeals" DROP COLUMN IF EXISTS "tg_chat_id";
  DROP TABLE IF EXISTS "tg_messages";
  DROP TABLE IF EXISTS "tg_links";
  DROP TABLE IF EXISTS "tg_replies";
  DROP TABLE IF EXISTS "tg_chats";
  DROP TYPE IF EXISTS "public"."enum_tg_messages_dir";
  DROP TYPE IF EXISTS "public"."enum_tg_messages_file_kind";
  `)
}
