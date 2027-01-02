import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_student_orgs_status" AS ENUM('yetakchida', 'kengashda', 'tuzatish', 'qabul', 'rad', 'bekor');
  CREATE TYPE "public"."enum_student_orgs_scope" AS ENUM('ott', 'otlararo', 'shahar');
  CREATE TYPE "public"."enum_student_org_news_status" AS ENUM('kutmoqda', 'qabul', 'rad');
  CREATE TYPE "public"."enum_student_org_invites_javob" AS ENUM('ariza', 'ishlamaydi', 'rahbar_emas');
  CREATE TABLE "student_orgs" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_student_orgs_status" DEFAULT 'yetakchida' NOT NULL,
  	"name" varchar NOT NULL,
  	"kalit" varchar,
  	"kind" varchar NOT NULL,
  	"direction" varchar NOT NULL,
  	"direction2" varchar,
  	"scope" "enum_student_orgs_scope" DEFAULT 'ott' NOT NULL,
  	"place" varchar,
  	"logo_id" integer,
  	"goal" varchar NOT NULL,
  	"works" jsonb NOT NULL,
  	"results" varchar,
  	"often" varchar,
  	"founded" numeric NOT NULL,
  	"founder" varchar,
  	"history" varchar,
  	"official" varchar,
  	"total" numeric,
  	"girls" numeric,
  	"plan" varchar,
  	"problem" varchar,
  	"head_study" varchar,
  	"size" numeric NOT NULL,
  	"telegram" varchar,
  	"instagram" varchar,
  	"needs" jsonb,
  	"head_id" integer,
  	"head_name" varchar NOT NULL,
  	"head_phone" varchar,
  	"head_role" varchar NOT NULL,
  	"head_since" numeric,
  	"head_about" varchar,
  	"head_public" boolean DEFAULT false,
  	"team" jsonb,
  	"meet" varchar,
  	"meet_place" varchar,
  	"join" varchar,
  	"gives" varchar,
  	"leader_name" varchar,
  	"leader_view" varchar,
  	"leader_note" varchar,
  	"leader_at" timestamp(3) with time zone,
  	"reason" varchar,
  	"decided_by" varchar,
  	"decided_at" timestamp(3) with time zone,
  	"cert_no" varchar,
  	"cert_issued_at" timestamp(3) with time zone,
  	"cert_token" varchar NOT NULL,
  	"cert_code" varchar NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "student_org_news" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"org_id" integer NOT NULL,
  	"status" "enum_student_org_news_status" DEFAULT 'kutmoqda' NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar NOT NULL,
  	"day" varchar NOT NULL,
  	"link" varchar,
  	"reason" varchar,
  	"decided_by" varchar,
  	"decided_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "student_org_invites" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tg" varchar NOT NULL,
  	"hub_no" varchar,
  	"name" varchar NOT NULL,
  	"kind" varchar,
  	"direction" varchar,
  	"place" varchar,
  	"founded" numeric,
  	"size" numeric,
  	"person" varchar,
  	"role" varchar,
  	"username" varchar,
  	"javob" "enum_student_org_invites_javob",
  	"javob_at" timestamp(3) with time zone,
  	"org_id" integer,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "student_org_photos" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"news_id" integer NOT NULL,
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
  
  CREATE TABLE "org_logos" (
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
  
  ALTER TABLE "tg_chats" ADD COLUMN "tuzilma" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_orgs_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_org_news_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_org_invites_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "student_org_photos_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "org_logos_id" integer;
  ALTER TABLE "student_orgs" ADD CONSTRAINT "student_orgs_logo_id_org_logos_id_fk" FOREIGN KEY ("logo_id") REFERENCES "public"."org_logos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "student_orgs" ADD CONSTRAINT "student_orgs_head_id_tg_chats_id_fk" FOREIGN KEY ("head_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "student_org_news" ADD CONSTRAINT "student_org_news_org_id_student_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."student_orgs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "student_org_invites" ADD CONSTRAINT "student_org_invites_org_id_student_orgs_id_fk" FOREIGN KEY ("org_id") REFERENCES "public"."student_orgs"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "student_org_photos" ADD CONSTRAINT "student_org_photos_news_id_student_org_news_id_fk" FOREIGN KEY ("news_id") REFERENCES "public"."student_org_news"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "student_orgs_status_idx" ON "student_orgs" USING btree ("status");
  CREATE INDEX "student_orgs_kalit_idx" ON "student_orgs" USING btree ("kalit");
  CREATE INDEX "student_orgs_place_idx" ON "student_orgs" USING btree ("place");
  CREATE INDEX "student_orgs_logo_idx" ON "student_orgs" USING btree ("logo_id");
  CREATE INDEX "student_orgs_head_idx" ON "student_orgs" USING btree ("head_id");
  CREATE UNIQUE INDEX "student_orgs_cert_no_idx" ON "student_orgs" USING btree ("cert_no");
  CREATE UNIQUE INDEX "student_orgs_cert_token_idx" ON "student_orgs" USING btree ("cert_token");
  CREATE UNIQUE INDEX "student_orgs_cert_code_idx" ON "student_orgs" USING btree ("cert_code");
  CREATE INDEX "student_orgs_updated_at_idx" ON "student_orgs" USING btree ("updated_at");
  CREATE INDEX "student_orgs_created_at_idx" ON "student_orgs" USING btree ("created_at");
  CREATE INDEX "student_org_news_org_idx" ON "student_org_news" USING btree ("org_id");
  CREATE INDEX "student_org_news_status_idx" ON "student_org_news" USING btree ("status");
  CREATE INDEX "student_org_news_updated_at_idx" ON "student_org_news" USING btree ("updated_at");
  CREATE INDEX "student_org_news_created_at_idx" ON "student_org_news" USING btree ("created_at");
  CREATE INDEX "student_org_invites_tg_idx" ON "student_org_invites" USING btree ("tg");
  CREATE INDEX "student_org_invites_javob_idx" ON "student_org_invites" USING btree ("javob");
  CREATE INDEX "student_org_invites_org_idx" ON "student_org_invites" USING btree ("org_id");
  CREATE INDEX "student_org_invites_updated_at_idx" ON "student_org_invites" USING btree ("updated_at");
  CREATE INDEX "student_org_invites_created_at_idx" ON "student_org_invites" USING btree ("created_at");
  CREATE INDEX "student_org_photos_news_idx" ON "student_org_photos" USING btree ("news_id");
  CREATE INDEX "student_org_photos_updated_at_idx" ON "student_org_photos" USING btree ("updated_at");
  CREATE INDEX "student_org_photos_created_at_idx" ON "student_org_photos" USING btree ("created_at");
  CREATE UNIQUE INDEX "student_org_photos_filename_idx" ON "student_org_photos" USING btree ("filename");
  CREATE INDEX "org_logos_updated_at_idx" ON "org_logos" USING btree ("updated_at");
  CREATE INDEX "org_logos_created_at_idx" ON "org_logos" USING btree ("created_at");
  CREATE UNIQUE INDEX "org_logos_filename_idx" ON "org_logos" USING btree ("filename");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_orgs_fk" FOREIGN KEY ("student_orgs_id") REFERENCES "public"."student_orgs"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_org_news_fk" FOREIGN KEY ("student_org_news_id") REFERENCES "public"."student_org_news"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_org_invites_fk" FOREIGN KEY ("student_org_invites_id") REFERENCES "public"."student_org_invites"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_student_org_photos_fk" FOREIGN KEY ("student_org_photos_id") REFERENCES "public"."student_org_photos"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_org_logos_fk" FOREIGN KEY ("org_logos_id") REFERENCES "public"."org_logos"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_student_orgs_id_idx" ON "payload_locked_documents_rels" USING btree ("student_orgs_id");
  CREATE INDEX "payload_locked_documents_rels_student_org_news_id_idx" ON "payload_locked_documents_rels" USING btree ("student_org_news_id");
  CREATE INDEX "payload_locked_documents_rels_student_org_invites_id_idx" ON "payload_locked_documents_rels" USING btree ("student_org_invites_id");
  CREATE INDEX "payload_locked_documents_rels_student_org_photos_id_idx" ON "payload_locked_documents_rels" USING btree ("student_org_photos_id");
  CREATE INDEX "payload_locked_documents_rels_org_logos_id_idx" ON "payload_locked_documents_rels" USING btree ("org_logos_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "student_orgs" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "student_org_news" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "student_org_invites" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "student_org_photos" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "org_logos" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "student_orgs" CASCADE;
  DROP TABLE "student_org_news" CASCADE;
  DROP TABLE "student_org_invites" CASCADE;
  DROP TABLE "student_org_photos" CASCADE;
  DROP TABLE "org_logos" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_orgs_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_org_news_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_org_invites_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_student_org_photos_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_org_logos_fk";
  
  DROP INDEX "payload_locked_documents_rels_student_orgs_id_idx";
  DROP INDEX "payload_locked_documents_rels_student_org_news_id_idx";
  DROP INDEX "payload_locked_documents_rels_student_org_invites_id_idx";
  DROP INDEX "payload_locked_documents_rels_student_org_photos_id_idx";
  DROP INDEX "payload_locked_documents_rels_org_logos_id_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "tuzilma";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_orgs_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_org_news_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_org_invites_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "student_org_photos_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "org_logos_id";
  DROP TYPE "public"."enum_student_orgs_status";
  DROP TYPE "public"."enum_student_orgs_scope";
  DROP TYPE "public"."enum_student_org_news_status";
  DROP TYPE "public"."enum_student_org_invites_javob";`)
}
