import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TABLE "xodim_jurnali" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"tur" varchar NOT NULL,
  	"yozuv" numeric NOT NULL,
  	"amal" varchar NOT NULL,
  	"izoh" varchar,
  	"kim" varchar NOT NULL,
  	"xodim" numeric,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  ALTER TABLE "tg_chats" ADD COLUMN "kut_at" timestamp(3) with time zone;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "xodim_jurnali_id" integer;
  CREATE INDEX "xodim_jurnali_tur_idx" ON "xodim_jurnali" USING btree ("tur");
  CREATE INDEX "xodim_jurnali_yozuv_idx" ON "xodim_jurnali" USING btree ("yozuv");
  CREATE INDEX "xodim_jurnali_updated_at_idx" ON "xodim_jurnali" USING btree ("updated_at");
  CREATE INDEX "xodim_jurnali_created_at_idx" ON "xodim_jurnali" USING btree ("created_at");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_xodim_jurnali_fk" FOREIGN KEY ("xodim_jurnali_id") REFERENCES "public"."xodim_jurnali"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "tg_chats_kut_at_idx" ON "tg_chats" USING btree ("kut_at");
  CREATE INDEX "payload_locked_documents_rels_xodim_jurnali_id_idx" ON "payload_locked_documents_rels" USING btree ("xodim_jurnali_id");`)
  // xodim javobidan keyin yozilgan, hali javobsiz savollar: navbat shulardan boshlanadi. Buyruqlar va bir so‘zli xabarlar olinmaydi
  await db.execute(sql`
  WITH j AS (SELECT "chat_id", max("created_at") AS oxirgi FROM "tg_messages" WHERE "dir" = 'out' AND "by" IS NOT NULL AND "by" NOT LIKE 'raqam:%' GROUP BY 1),
  k AS (
    SELECT m."chat_id", min(m."created_at") AS beri FROM "tg_messages" m LEFT JOIN j ON j."chat_id" = m."chat_id"
    WHERE m."dir" = 'in' AND (j.oxirgi IS NULL OR m."created_at" > j.oxirgi) AND (m."file_id" IS NOT NULL OR (length(coalesce(m."text", '')) > 8 AND m."text" NOT LIKE '/%'))
    GROUP BY 1
  )
  UPDATE "tg_chats" c SET "kut_at" = k.beri FROM k WHERE k."chat_id" = c."id" AND c."closed" IS NOT TRUE;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "xodim_jurnali" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "xodim_jurnali" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_xodim_jurnali_fk";
  
  DROP INDEX "tg_chats_kut_at_idx";
  DROP INDEX "payload_locked_documents_rels_xodim_jurnali_id_idx";
  ALTER TABLE "tg_chats" DROP COLUMN "kut_at";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "xodim_jurnali_id";`)
}
