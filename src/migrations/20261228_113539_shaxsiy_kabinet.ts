import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_achievements_status" AS ENUM('yangi', 'qabul', 'rad', 'ozi');
  CREATE TYPE "public"."enum_achievements_kind" AS ENUM('tanlov', 'loyiha', 'sport', 'talim', 'ilmiy', 'mukofot', 'konikma', 'til', 'tajriba');
  CREATE TABLE "achievements" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_achievements_status" DEFAULT 'ozi' NOT NULL,
  	"name" varchar NOT NULL,
  	"kind" "enum_achievements_kind" NOT NULL,
  	"title" varchar NOT NULL,
  	"year" numeric NOT NULL,
  	"text" varchar,
  	"file_id" integer,
  	"link" varchar,
  	"level" varchar,
  	"from" varchar,
  	"to" varchar,
  	"reason" varchar,
  	"decided_at" timestamp(3) with time zone,
  	"file_hash" varchar,
  	"chat_id" integer NOT NULL,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "tg_chats" ADD COLUMN "kabinet_hash" varchar;
  ALTER TABLE "tg_chats" ADD COLUMN "kabinet_ver" numeric DEFAULT 0;
  ALTER TABLE "tg_chats" ADD COLUMN "kabinet_xato" numeric DEFAULT 0;
  ALTER TABLE "tg_chats" ADD COLUMN "kabinet_xato_at" timestamp(3) with time zone;
  ALTER TABLE "tg_chats" ADD COLUMN "pub_token" varchar;
  ALTER TABLE "tg_chats" ADD COLUMN "pub_on" boolean DEFAULT false;
  ALTER TABLE "tg_chats" ADD COLUMN "pub_kor" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "achievements_id" integer;
  ALTER TABLE "achievements" ADD CONSTRAINT "achievements_file_id_appeal_files_id_fk" FOREIGN KEY ("file_id") REFERENCES "public"."appeal_files"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "achievements" ADD CONSTRAINT "achievements_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "achievements_status_idx" ON "achievements" USING btree ("status");
  CREATE INDEX "achievements_file_idx" ON "achievements" USING btree ("file_id");
  CREATE INDEX "achievements_link_idx" ON "achievements" USING btree ("link");
  CREATE INDEX "achievements_file_hash_idx" ON "achievements" USING btree ("file_hash");
  CREATE INDEX "achievements_chat_idx" ON "achievements" USING btree ("chat_id");
  CREATE INDEX "achievements_updated_at_idx" ON "achievements" USING btree ("updated_at");
  CREATE INDEX "achievements_created_at_idx" ON "achievements" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_achievements_fk" FOREIGN KEY ("achievements_id") REFERENCES "public"."achievements"("id") ON DELETE cascade ON UPDATE no action;
  CREATE UNIQUE INDEX "tg_chats_pub_token_idx" ON "tg_chats" USING btree ("pub_token");
  CREATE INDEX "payload_locked_documents_rels_achievements_id_idx" ON "payload_locked_documents_rels" USING btree ("achievements_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "achievements" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "achievements" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_achievements_fk";
  
  DROP INDEX "tg_chats_pub_token_idx";
  DROP INDEX "payload_locked_documents_rels_achievements_id_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "kabinet_hash";
  ALTER TABLE "tg_chats" DROP COLUMN "kabinet_ver";
  ALTER TABLE "tg_chats" DROP COLUMN "kabinet_xato";
  ALTER TABLE "tg_chats" DROP COLUMN "kabinet_xato_at";
  ALTER TABLE "tg_chats" DROP COLUMN "pub_token";
  ALTER TABLE "tg_chats" DROP COLUMN "pub_on";
  ALTER TABLE "tg_chats" DROP COLUMN "pub_kor";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "achievements_id";
  DROP TYPE "public"."enum_achievements_status";
  DROP TYPE "public"."enum_achievements_kind";`)
}
