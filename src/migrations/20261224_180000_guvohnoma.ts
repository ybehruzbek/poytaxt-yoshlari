import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * A’zolik guvohnomasi: arizaga guvohnoma maydonlari, a’zo suratlari va raqam hisoblagichi.
 * Faqat yangi ustun va jadvallar qo‘shiladi — mavjud arizalar o‘zgarmaydi.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_memberships_citizenship" AS ENUM('uz', 'yoq');
  CREATE TYPE "public"."enum_memberships_level" AS ENUM('azo', 'faol', 'tashabbuskor', 'peshqadam');
  CREATE TABLE "membership_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"url" varchar,
  	"thumbnail_u_r_l" varchar,
  	"filename" varchar,
  	"mime_type" varchar,
  	"filesize" numeric,
  	"width" numeric,
  	"height" numeric,
  	"focal_x" numeric,
  	"focal_y" numeric
  );
  
  CREATE TABLE "cert_counters" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"year" numeric NOT NULL,
  	"last" numeric NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "memberships" ADD COLUMN "last_name" varchar;
  ALTER TABLE "memberships" ADD COLUMN "first_name" varchar;
  ALTER TABLE "memberships" ADD COLUMN "patronymic" varchar;
  ALTER TABLE "memberships" ADD COLUMN "birth_date" varchar;
  ALTER TABLE "memberships" ADD COLUMN "citizenship" "enum_memberships_citizenship";
  ALTER TABLE "memberships" ADD COLUMN "photo_id" integer;
  ALTER TABLE "memberships" ADD COLUMN "level" "enum_memberships_level" DEFAULT 'azo';
  ALTER TABLE "memberships" ADD COLUMN "cert_no" varchar;
  ALTER TABLE "memberships" ADD COLUMN "cert_issued_at" varchar;
  ALTER TABLE "memberships" ADD COLUMN "cert_valid_until" varchar;
  ALTER TABLE "memberships" ADD COLUMN "cert_revoked_at" timestamp(3) with time zone;
  ALTER TABLE "memberships" ADD COLUMN "cert_token" varchar;
  ALTER TABLE "memberships" ADD COLUMN "cert_code" varchar;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "membership_photos_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "cert_counters_id" integer;
  CREATE INDEX "membership_photos_updated_at_idx" ON "membership_photos" USING btree ("updated_at");
  CREATE INDEX "membership_photos_created_at_idx" ON "membership_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "membership_photos_filename_idx" ON "membership_photos" USING btree ("filename");
  CREATE UNIQUE INDEX "cert_counters_year_idx" ON "cert_counters" USING btree ("year");
  CREATE INDEX "cert_counters_updated_at_idx" ON "cert_counters" USING btree ("updated_at");
  CREATE INDEX "cert_counters_created_at_idx" ON "cert_counters" USING btree ("created_at");
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_photo_id_membership_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_membership_photos_fk" FOREIGN KEY ("membership_photos_id") REFERENCES "public"."membership_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_cert_counters_fk" FOREIGN KEY ("cert_counters_id") REFERENCES "public"."cert_counters"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "memberships_photo_idx" ON "memberships" USING btree ("photo_id");
  CREATE UNIQUE INDEX "memberships_cert_no_idx" ON "memberships" USING btree ("cert_no");
  CREATE UNIQUE INDEX "memberships_cert_token_idx" ON "memberships" USING btree ("cert_token");
  CREATE UNIQUE INDEX "memberships_cert_code_idx" ON "memberships" USING btree ("cert_code");
  CREATE INDEX "payload_locked_documents_rels_membership_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("membership_photos_id");
  CREATE INDEX "payload_locked_documents_rels_cert_counters_id_idx" ON "payload_locked_documents_rels" USING btree ("cert_counters_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "membership_photos_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN IF EXISTS "cert_counters_id";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "last_name";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "first_name";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "patronymic";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "birth_date";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "citizenship";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "photo_id";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "level";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_no";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_issued_at";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_valid_until";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_revoked_at";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_token";
  ALTER TABLE "memberships" DROP COLUMN IF EXISTS "cert_code";
  DROP TABLE IF EXISTS "membership_photos";
  DROP TABLE IF EXISTS "cert_counters";
  DROP TYPE IF EXISTS "public"."enum_memberships_citizenship";
  DROP TYPE IF EXISTS "public"."enum_memberships_level";
  `)
}
