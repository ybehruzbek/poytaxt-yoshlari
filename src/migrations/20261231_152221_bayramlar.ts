import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "bayramlar" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"nomi" varchar NOT NULL,
  	"dan" varchar NOT NULL,
  	"gacha" varchar NOT NULL,
  	"izoh" varchar NOT NULL,
  	"joy" jsonb,
  	"yetakchilar_id" integer,
  	"koordinatorlar_id" integer,
  	"azolar_id" integer,
  	"kim" varchar,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "bayram_fonlari" (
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
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "bayramlar_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "bayram_fonlari_id" integer;
  ALTER TABLE "bayramlar" ADD CONSTRAINT "bayramlar_yetakchilar_id_bayram_fonlari_id_fk" FOREIGN KEY ("yetakchilar_id") REFERENCES "public"."bayram_fonlari"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "bayramlar" ADD CONSTRAINT "bayramlar_koordinatorlar_id_bayram_fonlari_id_fk" FOREIGN KEY ("koordinatorlar_id") REFERENCES "public"."bayram_fonlari"("id") ON DELETE set null ON UPDATE no action;
  ALTER TABLE "bayramlar" ADD CONSTRAINT "bayramlar_azolar_id_bayram_fonlari_id_fk" FOREIGN KEY ("azolar_id") REFERENCES "public"."bayram_fonlari"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "bayramlar_yetakchilar_idx" ON "bayramlar" USING btree ("yetakchilar_id");
  CREATE INDEX "bayramlar_koordinatorlar_idx" ON "bayramlar" USING btree ("koordinatorlar_id");
  CREATE INDEX "bayramlar_azolar_idx" ON "bayramlar" USING btree ("azolar_id");
  CREATE INDEX "bayramlar_updated_at_idx" ON "bayramlar" USING btree ("updated_at");
  CREATE INDEX "bayramlar_created_at_idx" ON "bayramlar" USING btree ("created_at");
  CREATE INDEX "bayram_fonlari_updated_at_idx" ON "bayram_fonlari" USING btree ("updated_at");
  CREATE INDEX "bayram_fonlari_created_at_idx" ON "bayram_fonlari" USING btree ("created_at");
  CREATE UNIQUE INDEX "bayram_fonlari_filename_idx" ON "bayram_fonlari" USING btree ("filename");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_bayramlar_fk" FOREIGN KEY ("bayramlar_id") REFERENCES "public"."bayramlar"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_bayram_fonlari_fk" FOREIGN KEY ("bayram_fonlari_id") REFERENCES "public"."bayram_fonlari"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_bayramlar_id_idx" ON "payload_locked_documents_rels" USING btree ("bayramlar_id");
  CREATE INDEX "payload_locked_documents_rels_bayram_fonlari_id_idx" ON "payload_locked_documents_rels" USING btree ("bayram_fonlari_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "bayramlar" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "bayram_fonlari" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "bayramlar" CASCADE;
  DROP TABLE "bayram_fonlari" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_bayramlar_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT IF EXISTS "payload_locked_documents_rels_bayram_fonlari_fk";
  
  DROP INDEX IF EXISTS "payload_locked_documents_rels_bayramlar_id_idx";
  DROP INDEX IF EXISTS "payload_locked_documents_rels_bayram_fonlari_id_idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "bayramlar_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "bayram_fonlari_id";`)
}
