import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_meets_status" AS ENUM('qoralama', 'ochiq', 'yopiq', 'yakunlandi', 'bekor');
  CREATE TYPE "public"."enum_meets_audience" AS ENUM('hamma', 'talaba', 'oquvchi', 'ishlaydi', 'koordinator', 'tashkilot');
  CREATE TYPE "public"."enum_meet_people_status" AS ENUM('taklif', 'boradi', 'navbat', 'bormaydi');
  CREATE TYPE "public"."enum_meet_people_came_how" AS ENUM('qr', 'zal', 'qolda');
  CREATE TYPE "public"."enum_meet_people_role" AS ENUM('qatnashchi', 'yordamchi', 'volontyor', 'tashkilotchi');
  CREATE TABLE "meets" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"title" varchar NOT NULL,
  	"text" varchar,
  	"start" timestamp(3) with time zone NOT NULL,
  	"end" timestamp(3) with time zone NOT NULL,
  	"place" varchar NOT NULL,
  	"map" varchar,
  	"status" "enum_meets_status" DEFAULT 'qoralama' NOT NULL,
  	"audience" "enum_meets_audience" DEFAULT 'hamma' NOT NULL,
  	"places" jsonb,
  	"limit" numeric,
  	"friends" boolean DEFAULT true,
  	"secret" varchar NOT NULL,
  	"invite_at" timestamp(3) with time zone,
  	"invite_done" boolean DEFAULT false,
  	"by" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "meet_people" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"meet_id" integer NOT NULL,
  	"chat_id" integer,
  	"key" varchar NOT NULL,
  	"token" varchar NOT NULL,
  	"name" varchar,
  	"place" varchar,
  	"phone" varchar,
  	"status" "enum_meet_people_status" DEFAULT 'taklif' NOT NULL,
  	"answered_at" timestamp(3) with time zone,
  	"inviter_id" integer,
  	"came_at" timestamp(3) with time zone,
  	"came_how" "enum_meet_people_came_how",
  	"came_by" varchar,
  	"role" "enum_meet_people_role" DEFAULT 'qatnashchi' NOT NULL,
  	"hours" numeric,
  	"hours_added" boolean DEFAULT false,
  	"scanner" boolean DEFAULT false,
  	"rating" numeric,
  	"feedback" varchar,
  	"sent" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "tg_chats" ADD COLUMN "tadbir_yoq" boolean DEFAULT false;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "meets_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "meet_people_id" integer;
  ALTER TABLE "meet_people" ADD CONSTRAINT "meet_people_meet_id_meets_id_fk" FOREIGN KEY ("meet_id") REFERENCES "public"."meets"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meet_people" ADD CONSTRAINT "meet_people_chat_id_tg_chats_id_fk" FOREIGN KEY ("chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "meet_people" ADD CONSTRAINT "meet_people_inviter_id_tg_chats_id_fk" FOREIGN KEY ("inviter_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "meets_start_idx" ON "meets" USING btree ("start");
  CREATE INDEX "meets_status_idx" ON "meets" USING btree ("status");
  CREATE INDEX "meets_updated_at_idx" ON "meets" USING btree ("updated_at");
  CREATE INDEX "meets_created_at_idx" ON "meets" USING btree ("created_at");
  CREATE INDEX "meet_people_meet_idx" ON "meet_people" USING btree ("meet_id");
  CREATE INDEX "meet_people_chat_idx" ON "meet_people" USING btree ("chat_id");
  CREATE UNIQUE INDEX "meet_people_key_idx" ON "meet_people" USING btree ("key");
  CREATE UNIQUE INDEX "meet_people_token_idx" ON "meet_people" USING btree ("token");
  CREATE INDEX "meet_people_status_idx" ON "meet_people" USING btree ("status");
  CREATE INDEX "meet_people_inviter_idx" ON "meet_people" USING btree ("inviter_id");
  CREATE INDEX "meet_people_came_at_idx" ON "meet_people" USING btree ("came_at");
  CREATE INDEX "meet_people_updated_at_idx" ON "meet_people" USING btree ("updated_at");
  CREATE INDEX "meet_people_created_at_idx" ON "meet_people" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_meets_fk" FOREIGN KEY ("meets_id") REFERENCES "public"."meets"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_meet_people_fk" FOREIGN KEY ("meet_people_id") REFERENCES "public"."meet_people"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_meets_id_idx" ON "payload_locked_documents_rels" USING btree ("meets_id");
  CREATE INDEX "payload_locked_documents_rels_meet_people_id_idx" ON "payload_locked_documents_rels" USING btree ("meet_people_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "meets" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "meet_people" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "meets" CASCADE;
  DROP TABLE "meet_people" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_meets_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_meet_people_fk";
  
  DROP INDEX "payload_locked_documents_rels_meets_id_idx";
  DROP INDEX "payload_locked_documents_rels_meet_people_id_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "tadbir_yoq";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "meets_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "meet_people_id";
  DROP TYPE "public"."enum_meets_status";
  DROP TYPE "public"."enum_meets_audience";
  DROP TYPE "public"."enum_meet_people_status";
  DROP TYPE "public"."enum_meet_people_came_how";
  DROP TYPE "public"."enum_meet_people_role";`)
}
