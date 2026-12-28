import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_volunteers_level" AS ENUM('volontyor', 'lider', 'bosh');
  CREATE TABLE "volunteers_hours" (
  	"_order" integer NOT NULL,
  	"_parent_id" integer NOT NULL,
  	"id" varchar PRIMARY KEY NOT NULL,
  	"date" varchar NOT NULL,
  	"title" varchar NOT NULL,
  	"task" varchar,
  	"hours" numeric NOT NULL,
  	"by" varchar
  );
  
  ALTER TABLE "volunteers" ADD COLUMN "last_name" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "first_name" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "patronymic" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "birth_date" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "photo_id" integer;
  ALTER TABLE "volunteers" ADD COLUMN "level" "enum_volunteers_level" DEFAULT 'volontyor';
  ALTER TABLE "volunteers" ADD COLUMN "direction" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "team" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "cert_no" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "cert_issued_at" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "cert_valid_until" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "cert_revoked_at" timestamp(3) with time zone;
  ALTER TABLE "volunteers" ADD COLUMN "cert_token" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "cert_code" varchar;
  ALTER TABLE "azolik_sahifa" ADD COLUMN "obuna_murojaat" boolean DEFAULT true;
  ALTER TABLE "_azolik_sahifa_v" ADD COLUMN "version_obuna_murojaat" boolean DEFAULT true;
  ALTER TABLE "volunteers_hours" ADD CONSTRAINT "volunteers_hours_parent_id_fk" FOREIGN KEY ("_parent_id") REFERENCES "public"."volunteers"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "volunteers_hours_order_idx" ON "volunteers_hours" USING btree ("_order");
  CREATE INDEX "volunteers_hours_parent_id_idx" ON "volunteers_hours" USING btree ("_parent_id");
  ALTER TABLE "volunteers" ADD CONSTRAINT "volunteers_photo_id_membership_photos_id_fk" FOREIGN KEY ("photo_id") REFERENCES "public"."membership_photos"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "volunteers_photo_idx" ON "volunteers" USING btree ("photo_id");
  CREATE UNIQUE INDEX "volunteers_cert_no_idx" ON "volunteers" USING btree ("cert_no");
  CREATE UNIQUE INDEX "volunteers_cert_token_idx" ON "volunteers" USING btree ("cert_token");
  CREATE UNIQUE INDEX "volunteers_cert_code_idx" ON "volunteers" USING btree ("cert_code");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "volunteers_hours" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "volunteers_hours" CASCADE;
  ALTER TABLE "volunteers" DROP CONSTRAINT "volunteers_photo_id_membership_photos_id_fk";
  
  DROP INDEX "volunteers_photo_idx";
  DROP INDEX "volunteers_cert_no_idx";
  DROP INDEX "volunteers_cert_token_idx";
  DROP INDEX "volunteers_cert_code_idx";
  ALTER TABLE "volunteers" DROP COLUMN "last_name";
  ALTER TABLE "volunteers" DROP COLUMN "first_name";
  ALTER TABLE "volunteers" DROP COLUMN "patronymic";
  ALTER TABLE "volunteers" DROP COLUMN "birth_date";
  ALTER TABLE "volunteers" DROP COLUMN "photo_id";
  ALTER TABLE "volunteers" DROP COLUMN "level";
  ALTER TABLE "volunteers" DROP COLUMN "direction";
  ALTER TABLE "volunteers" DROP COLUMN "team";
  ALTER TABLE "volunteers" DROP COLUMN "cert_no";
  ALTER TABLE "volunteers" DROP COLUMN "cert_issued_at";
  ALTER TABLE "volunteers" DROP COLUMN "cert_valid_until";
  ALTER TABLE "volunteers" DROP COLUMN "cert_revoked_at";
  ALTER TABLE "volunteers" DROP COLUMN "cert_token";
  ALTER TABLE "volunteers" DROP COLUMN "cert_code";
  ALTER TABLE "azolik_sahifa" DROP COLUMN "obuna_murojaat";
  ALTER TABLE "_azolik_sahifa_v" DROP COLUMN "version_obuna_murojaat";
  DROP TYPE "public"."enum_volunteers_level";`)
}
