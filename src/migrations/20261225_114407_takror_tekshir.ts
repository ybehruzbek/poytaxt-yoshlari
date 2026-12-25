import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_memberships_status" ADD VALUE 'tekshir' BEFORE 'yuborildi';
  ALTER TABLE "memberships" ADD COLUMN "dup_of_id" integer;
  ALTER TABLE "memberships" ADD CONSTRAINT "memberships_dup_of_id_memberships_id_fk" FOREIGN KEY ("dup_of_id") REFERENCES "public"."memberships"("id") ON DELETE set null ON UPDATE no action;
  CREATE INDEX "memberships_dup_of_idx" ON "memberships" USING btree ("dup_of_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "memberships" DROP CONSTRAINT "memberships_dup_of_id_memberships_id_fk";
  
  ALTER TABLE "memberships" ALTER COLUMN "status" SET DATA TYPE text;
  ALTER TABLE "memberships" ALTER COLUMN "status" SET DEFAULT 'yangi'::text;
  DROP TYPE "public"."enum_memberships_status";
  CREATE TYPE "public"."enum_memberships_status" AS ENUM('yangi', 'takror', 'yuborildi', 'qabul', 'rad');
  ALTER TABLE "memberships" ALTER COLUMN "status" SET DEFAULT 'yangi'::"public"."enum_memberships_status";
  ALTER TABLE "memberships" ALTER COLUMN "status" SET DATA TYPE "public"."enum_memberships_status" USING "status"::"public"."enum_memberships_status";
  DROP INDEX "memberships_dup_of_idx";
  ALTER TABLE "memberships" DROP COLUMN "dup_of_id";`)
}
