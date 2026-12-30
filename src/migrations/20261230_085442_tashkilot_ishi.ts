import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "tashkilot_ishi" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"place" varchar NOT NULL,
  	"holat" varchar,
  	"masul" varchar,
  	"izoh" varchar,
  	"kim" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "officers" ADD COLUMN "leader_note" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "tashkilot_ishi_id" integer;
  CREATE UNIQUE INDEX "tashkilot_ishi_place_idx" ON "tashkilot_ishi" USING btree ("place");
  CREATE INDEX "tashkilot_ishi_updated_at_idx" ON "tashkilot_ishi" USING btree ("updated_at");
  CREATE INDEX "tashkilot_ishi_created_at_idx" ON "tashkilot_ishi" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_tashkilot_ishi_fk" FOREIGN KEY ("tashkilot_ishi_id") REFERENCES "public"."tashkilot_ishi"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_tashkilot_ishi_id_idx" ON "payload_locked_documents_rels" USING btree ("tashkilot_ishi_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "tashkilot_ishi" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "tashkilot_ishi" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_tashkilot_ishi_fk";
  
  DROP INDEX "payload_locked_documents_rels_tashkilot_ishi_id_idx";
  ALTER TABLE "officers" DROP COLUMN "leader_note";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "tashkilot_ishi_id";`)
}
