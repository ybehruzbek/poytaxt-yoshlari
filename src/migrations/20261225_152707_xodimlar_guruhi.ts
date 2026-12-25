import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tg_notices" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"key" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "tg_groups" ADD COLUMN "data" jsonb;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tg_notices_id" integer;
  CREATE UNIQUE INDEX "tg_notices_key_idx" ON "tg_notices" USING btree ("key");
  CREATE INDEX "tg_notices_updated_at_idx" ON "tg_notices" USING btree ("updated_at");
  CREATE INDEX "tg_notices_created_at_idx" ON "tg_notices" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tg_notices_fk" FOREIGN KEY ("tg_notices_id") REFERENCES "public"."tg_notices"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_tg_notices_id_idx" ON "payload_locked_documents_rels" USING btree ("tg_notices_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tg_notices" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tg_notices" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tg_notices_fk";
  
  DROP INDEX "payload_locked_documents_rels_tg_notices_id_idx";
  ALTER TABLE "tg_groups" DROP COLUMN "data";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tg_notices_id";`)
}
