import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tg_groups" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"chat_id" varchar,
  	"title" varchar,
  	"link" varchar,
  	"code_hash" varchar,
  	"code_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "volunteers" ADD COLUMN "tg_chat_id" integer;
  ALTER TABLE "volunteers" ADD COLUMN "invited_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_groups_id" integer;
  CREATE UNIQUE INDEX "tg_groups_key_idx" ON "tg_groups" USING btree ("key");
  CREATE INDEX "tg_groups_updated_at_idx" ON "tg_groups" USING btree ("updated_at");
  CREATE INDEX "tg_groups_created_at_idx" ON "tg_groups" USING btree ("created_at");
  ALTER TABLE "volunteers" ADD CONSTRAINT "volunteers_tg_chat_id_tg_chats_id_fk" FOREIGN KEY ("tg_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_groups_fk" FOREIGN KEY ("tg_groups_id") REFERENCES "public"."tg_groups"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "volunteers_tg_chat_idx" ON "volunteers" USING btree ("tg_chat_id");
  CREATE INDEX "payload_locked_documents_rels_tg_groups_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_groups_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_groups" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tg_groups" CASCADE;
  ALTER TABLE "volunteers" DROP CONSTRAINT "volunteers_tg_chat_id_tg_chats_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tg_groups_fk";
  
  DROP INDEX "volunteers_tg_chat_idx";
  DROP INDEX "payload_locked_documents_rels_tg_groups_id_idx";
  ALTER TABLE "volunteers" DROP COLUMN "tg_chat_id";
  ALTER TABLE "volunteers" DROP COLUMN "invited_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tg_groups_id";`)
}
