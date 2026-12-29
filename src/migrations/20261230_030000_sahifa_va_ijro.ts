import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_appeals_ijro" AS ENUM('yetakchida', 'natija', 'qabul');
  CREATE TYPE "public"."enum_appeals_ijro_natija" AS ENUM('hal', 'qisman', 'yoq');
  CREATE TYPE "public"."enum_appeal_steps_side" AS ENUM('kengash', 'yetakchi', 'murojaatchi');
  CREATE TYPE "public"."enum_appeal_steps_kind" AS ENUM('yonaltirildi', 'xabar', 'izoh', 'natija', 'qayta', 'qaytardi', 'olindi', 'qabul');
  CREATE TYPE "public"."enum_appeal_steps_file_kind" AS ENUM('rasm', 'fayl', 'ovoz', 'video');
  CREATE TABLE "appeal_steps" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"appeal_id" integer NOT NULL,
  	"side" "enum_appeal_steps_side" NOT NULL,
  	"kind" "enum_appeal_steps_kind" NOT NULL,
  	"by" varchar,
  	"text" varchar,
  	"hujjat_id" integer,
  	"file_id" varchar,
  	"file_name" varchar,
  	"file_kind" "enum_appeal_steps_file_kind",
  	"failed" boolean DEFAULT false,
  	"key" varchar,
  	"copy" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "appeals" ADD COLUMN "ijro" "enum_appeals_ijro";
  ALTER TABLE "appeals" ADD COLUMN "ijro_place" varchar;
  ALTER TABLE "appeals" ADD COLUMN "ijro_muddat" varchar;
  ALTER TABLE "appeals" ADD COLUMN "ijro_at" timestamp(3) with time zone;
  ALTER TABLE "appeals" ADD COLUMN "ijro_natija" "enum_appeals_ijro_natija";
  ALTER TABLE "appeals" ADD COLUMN "ijro_fayl" boolean DEFAULT false;
  ALTER TABLE "appeals" ADD COLUMN "ijro_yangi" numeric DEFAULT 0;
  ALTER TABLE "officers" ADD COLUMN "page_photo_id" integer;
  ALTER TABLE "tg_chats" ADD COLUMN "yt_qoralama" varchar;
  ALTER TABLE "leader_threads" ADD COLUMN "result" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "appeal_steps_id" integer;
  ALTER TABLE "appeal_steps" ADD CONSTRAINT "appeal_steps_appeal_id_appeals_id_fk" FOREIGN KEY ("appeal_id") REFERENCES "public"."appeals"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "appeal_steps" ADD CONSTRAINT "appeal_steps_hujjat_id_appeal_files_id_fk" FOREIGN KEY ("hujjat_id") REFERENCES "public"."appeal_files"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "appeal_steps_appeal_idx" ON "appeal_steps" USING btree ("appeal_id");
  CREATE INDEX "appeal_steps_hujjat_idx" ON "appeal_steps" USING btree ("hujjat_id");
  CREATE UNIQUE INDEX "appeal_steps_key_idx" ON "appeal_steps" USING btree ("key");
  CREATE INDEX "appeal_steps_copy_idx" ON "appeal_steps" USING btree ("copy");
  CREATE INDEX "appeal_steps_updated_at_idx" ON "appeal_steps" USING btree ("updated_at");
  CREATE INDEX "appeal_steps_created_at_idx" ON "appeal_steps" USING btree ("created_at");
  ALTER TABLE "officers" ADD CONSTRAINT "officers_page_photo_id_membership_photos_id_fk" FOREIGN KEY ("page_photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_appeal_steps_fk" FOREIGN KEY ("appeal_steps_id") REFERENCES "public"."appeal_steps"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "appeals_ijro_idx" ON "appeals" USING btree ("ijro");
  CREATE INDEX "appeals_ijro_place_idx" ON "appeals" USING btree ("ijro_place");
  CREATE INDEX "officers_page_photo_idx" ON "officers" USING btree ("page_photo_id");
  CREATE INDEX "payload_locked_documents_rels_appeal_steps_id_idx" ON "payload_locked_documents_rels" USING btree ("appeal_steps_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "appeal_steps" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "appeal_steps" CASCADE;
  ALTER TABLE "officers" DROP CONSTRAINT "officers_page_photo_id_membership_photos_id_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_appeal_steps_fk";
  
  DROP INDEX "appeals_ijro_idx";
  DROP INDEX "appeals_ijro_place_idx";
  DROP INDEX "officers_page_photo_idx";
  DROP INDEX "payload_locked_documents_rels_appeal_steps_id_idx";
  ALTER TABLE "appeals" DROP COLUMN "ijro";
  ALTER TABLE "appeals" DROP COLUMN "ijro_place";
  ALTER TABLE "appeals" DROP COLUMN "ijro_muddat";
  ALTER TABLE "appeals" DROP COLUMN "ijro_at";
  ALTER TABLE "appeals" DROP COLUMN "ijro_natija";
  ALTER TABLE "appeals" DROP COLUMN "ijro_fayl";
  ALTER TABLE "appeals" DROP COLUMN "ijro_yangi";
  ALTER TABLE "officers" DROP COLUMN "page_photo_id";
  ALTER TABLE "tg_chats" DROP COLUMN "yt_qoralama";
  ALTER TABLE "leader_threads" DROP COLUMN "result";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "appeal_steps_id";
  DROP TYPE "public"."enum_appeals_ijro";
  DROP TYPE "public"."enum_appeals_ijro_natija";
  DROP TYPE "public"."enum_appeal_steps_side";
  DROP TYPE "public"."enum_appeal_steps_kind";
  DROP TYPE "public"."enum_appeal_steps_file_kind";`)
}
