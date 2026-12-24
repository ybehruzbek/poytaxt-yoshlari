import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Yoshlar yetakchisi va koordinatorlar guvohnomasi arizalari: yangi jadval, mavjud ma’lumotga tegilmaydi */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_officers_status" AS ENUM('yangi', 'tavsiya', 'qabul', 'rad');
  CREATE TYPE "public"."enum_officers_leader_review" AS ENUM('ha', 'yoq');
  CREATE TYPE "public"."enum_officers_post" AS ENUM('yetakchi', 'fakultet', 'yonalish', 'hududiy');
  CREATE TABLE "officers" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"status" "enum_officers_status" DEFAULT 'yangi' NOT NULL,
  	"leader_review" "enum_officers_leader_review",
  	"post" "enum_officers_post" NOT NULL,
  	"name" varchar NOT NULL,
  	"last_name" varchar NOT NULL,
  	"first_name" varchar NOT NULL,
  	"patronymic" varchar,
  	"phone" varchar NOT NULL,
  	"email" varchar,
  	"place" varchar NOT NULL,
  	"unit" varchar,
  	"appointed_at" varchar NOT NULL,
  	"photo_id" integer,
  	"tg_chat_id" integer,
  	"cert_no" varchar,
  	"cert_issued_at" varchar,
  	"cert_valid_until" varchar,
  	"cert_revoked_at" timestamp(3) with time zone,
  	"cert_token" varchar,
  	"cert_code" varchar,
  	"note" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "officers_id" integer;
  ALTER TABLE "officers" ADD CONSTRAINT "officers_photo_id_membership_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "officers" ADD CONSTRAINT "officers_tg_chat_id_tg_chats_id_fk" FOREIGN KEY ("tg_chat_id") REFERENCES "public"."tg_chats"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "officers_place_idx" ON "officers" USING btree ("place");
  CREATE INDEX "officers_photo_idx" ON "officers" USING btree ("photo_id");
  CREATE INDEX "officers_tg_chat_idx" ON "officers" USING btree ("tg_chat_id");
  CREATE UNIQUE INDEX "officers_cert_no_idx" ON "officers" USING btree ("cert_no");
  CREATE UNIQUE INDEX "officers_cert_token_idx" ON "officers" USING btree ("cert_token");
  CREATE UNIQUE INDEX "officers_cert_code_idx" ON "officers" USING btree ("cert_code");
  CREATE INDEX "officers_updated_at_idx" ON "officers" USING btree ("updated_at");
  CREATE INDEX "officers_created_at_idx" ON "officers" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_officers_fk" FOREIGN KEY ("officers_id") REFERENCES "public"."officers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_officers_id_idx" ON "payload_locked_documents_rels" USING btree ("officers_id");`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "officers" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_officers_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_officers_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "officers_id";
  DROP TYPE "public"."enum_officers_status";
  DROP TYPE "public"."enum_officers_leader_review";
  DROP TYPE "public"."enum_officers_post";`)
}
