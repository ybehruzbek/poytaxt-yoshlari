import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_level_requests_status" ADD VALUE 'anketa' BEFORE 'qabul';
  CREATE TABLE "anketalar" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"member_id" integer NOT NULL,
  	"daraja" varchar NOT NULL,
  	"ochiq" jsonb,
  	"maxfiy" varchar,
  	"qoralama" varchar,
  	"ota_rozilik" varchar,
  	"rozilik" varchar,
  	"toliq_at" timestamp(3) with time zone,
  	"sorov_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "anketa_sozlama" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"yoqilgan" boolean DEFAULT false,
  	"updated_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "anketalar_id" integer;
  ALTER TABLE "anketalar" ADD CONSTRAINT "anketalar_member_id_memberships_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."memberships"("id") ON DELETE set null ON UPDATE no action;
  CREATE UNIQUE INDEX "anketalar_member_idx" ON "anketalar" USING btree ("member_id");
  CREATE INDEX "anketalar_toliq_at_idx" ON "anketalar" USING btree ("toliq_at");
  CREATE INDEX "anketalar_updated_at_idx" ON "anketalar" USING btree ("updated_at");
  CREATE INDEX "anketalar_created_at_idx" ON "anketalar" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_anketalar_fk" FOREIGN KEY ("anketalar_id") REFERENCES "public"."anketalar"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_anketalar_id_idx" ON "payload_locked_documents_rels" USING btree ("anketalar_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "anketalar" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "anketa_sozlama" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "anketalar" CASCADE;
  DROP TABLE "anketa_sozlama" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_anketalar_fk";
  
  ALTER TABLE "level_requests" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "level_requests" ALTER COLUMN "status" SET DEFAULT 'yangi'::text;
  DROP TYPE "public"."enum_level_requests_status";
  CREATE TYPE "public"."enum_level_requests_status" AS ENUM('yangi', 'tavsiya', 'qabul', 'rad');
  ALTER TABLE "level_requests" ALTER COLUMN "status" SET DEFAULT 'yangi'::"public"."enum_level_requests_status";
  ALTER TABLE "level_requests" ALTER COLUMN "status" SET DATA TYPE "public"."enum_level_requests_status" USING "status"::"public"."enum_level_requests_status";
  DROP INDEX "payload_locked_documents_rels_anketalar_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "anketalar_id";`)
}
