import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_officers_gender" AS ENUM('erkak', 'ayol');
  CREATE TYPE "public"."enum_officers_citizenship" AS ENUM('uz', 'yoq');
  ALTER TABLE "officers" ADD COLUMN "gender" "enum_officers_gender";
  ALTER TABLE "officers" ADD COLUMN "citizenship" "enum_officers_citizenship";`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "officers" DROP COLUMN "gender";
  ALTER TABLE "officers" DROP COLUMN "citizenship";
  DROP TYPE "public"."enum_officers_gender";
  DROP TYPE "public"."enum_officers_citizenship";`)
}
