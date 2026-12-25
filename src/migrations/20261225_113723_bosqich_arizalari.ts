import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_level_requests_status" AS ENUM('yangi', 'tavsiya', 'qabul', 'rad');
  CREATE TYPE "public"."enum_level_requests_from" AS ENUM('azo', 'faol', 'tashabbuskor', 'peshqadam');
  CREATE TYPE "public"."enum_level_requests_level" AS ENUM('azo', 'faol', 'tashabbuskor', 'peshqadam');
  CREATE TYPE "public"."enum_level_requests_leader_review" AS ENUM('ha', 'yoq');
  CREATE TABLE "level_requests" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_level_requests_status" DEFAULT 'yangi' NOT NULL,
  	"member_id" integer,
  	"name" varchar NOT NULL,
  	"place" varchar NOT NULL,
  	"from" "enum_level_requests_from" NOT NULL,
  	"level" "enum_level_requests_level" NOT NULL,
  	"text" varchar NOT NULL,
  	"leader_review" "enum_level_requests_leader_review",
  	"leader_note" varchar,
  	"reason" varchar,
  	"note" varchar,
  	"open_key" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "level_requests_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"appeal_files_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "level_requests_id" integer;
  ALTER TABLE "level_requests" ADD CONSTRAINT "level_requests_member_id_memberships_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."memberships"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "level_requests_rels" ADD CONSTRAINT "level_requests_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."level_requests"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "level_requests_rels" ADD CONSTRAINT "level_requests_rels_appeal_files_fk" FOREIGN KEY ("appeal_files_id") REFERENCES "public"."appeal_files"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "level_requests_status_idx" ON "level_requests" USING btree ("status");
  CREATE INDEX "level_requests_member_idx" ON "level_requests" USING btree ("member_id");
  CREATE INDEX "level_requests_place_idx" ON "level_requests" USING btree ("place");
  CREATE UNIQUE INDEX "level_requests_open_key_idx" ON "level_requests" USING btree ("open_key");
  CREATE INDEX "level_requests_updated_at_idx" ON "level_requests" USING btree ("updated_at");
  CREATE INDEX "level_requests_created_at_idx" ON "level_requests" USING btree ("created_at");
  CREATE INDEX "level_requests_rels_order_idx" ON "level_requests_rels" USING btree ("order");
  CREATE INDEX "level_requests_rels_parent_idx" ON "level_requests_rels" USING btree ("parent_id");
  CREATE INDEX "level_requests_rels_path_idx" ON "level_requests_rels" USING btree ("path");
  CREATE INDEX "level_requests_rels_appeal_files_id_idx" ON "level_requests_rels" USING btree ("appeal_files_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_level_requests_fk" FOREIGN KEY ("level_requests_id") REFERENCES "public"."level_requests"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_level_requests_id_idx" ON "payload_locked_documents_rels" USING btree ("level_requests_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "level_requests" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "level_requests_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "level_requests" CASCADE;
  DROP TABLE "level_requests_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_level_requests_fk";
  
  DROP INDEX "payload_locked_documents_rels_level_requests_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "level_requests_id";
  DROP TYPE "public"."enum_level_requests_status";
  DROP TYPE "public"."enum_level_requests_from";
  DROP TYPE "public"."enum_level_requests_level";
  DROP TYPE "public"."enum_level_requests_leader_review";`)
}
