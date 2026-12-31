import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tg_navbat" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"chat_id" integer NOT NULL,
  	"matn" varchar NOT NULL,
  	"tugmalar" jsonb,
  	"n" numeric DEFAULT 0,
  	"keyin" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_navbat_id" integer;
  ALTER TABLE "tg_navbat" ADD CONSTRAINT "tg_navbat_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "tg_navbat_chat_idx" ON "tg_navbat" USING btree ("chat_id");
  CREATE INDEX "tg_navbat_keyin_idx" ON "tg_navbat" USING btree ("keyin");
  CREATE INDEX "tg_navbat_updated_at_idx" ON "tg_navbat" USING btree ("updated_at");
  CREATE INDEX "tg_navbat_created_at_idx" ON "tg_navbat" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_navbat_fk" FOREIGN KEY ("tg_navbat_id") REFERENCES "public"."tg_navbat"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_tg_navbat_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_navbat_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_navbat" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tg_navbat" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tg_navbat_fk";
  
  DROP INDEX "payload_locked_documents_rels_tg_navbat_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tg_navbat_id";`)
}
