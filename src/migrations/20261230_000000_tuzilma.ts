import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TYPE "public"."enum_officers_post" ADD VALUE 'fakyonalish' BEFORE 'hududiy';
  ALTER TABLE "officers" ADD COLUMN "direction" varchar;
  ALTER TABLE "officers" ADD COLUMN "faculty" varchar;
  ALTER TABLE "officers" ADD COLUMN "major" varchar;
  ALTER TABLE "officers" ADD COLUMN "course" varchar;
  ALTER TABLE "officers" ADD COLUMN "publish" boolean DEFAULT false;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" ALTER COLUMN "post" SET DATA TYPE text;
  DROP TYPE "public"."enum_officers_post";
  CREATE TYPE "public"."enum_officers_post" AS ENUM('yetakchi', 'fakultet', 'yonalish', 'hududiy');
  ALTER TABLE "officers" ALTER COLUMN "post" SET DATA TYPE "public"."enum_officers_post" USING "post"::"public"."enum_officers_post";
  ALTER TABLE "officers" DROP COLUMN "direction";
  ALTER TABLE "officers" DROP COLUMN "faculty";
  ALTER TABLE "officers" DROP COLUMN "major";
  ALTER TABLE "officers" DROP COLUMN "course";
  ALTER TABLE "officers" DROP COLUMN "publish";`)
}
