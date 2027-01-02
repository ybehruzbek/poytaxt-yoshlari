import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "memberships" ADD COLUMN "birth_region" varchar;
  ALTER TABLE "memberships" ADD COLUMN "birth_district" varchar;
  ALTER TABLE "officers" ADD COLUMN "birth_region" varchar;
  ALTER TABLE "officers" ADD COLUMN "birth_district" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "birth_region" varchar;
  ALTER TABLE "volunteers" ADD COLUMN "birth_district" varchar;
  ALTER TABLE "student_orgs" ADD COLUMN "head_birth_date" varchar;
  ALTER TABLE "student_orgs" ADD COLUMN "head_birth_region" varchar;
  ALTER TABLE "student_orgs" ADD COLUMN "head_birth_district" varchar;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "memberships" DROP COLUMN "birth_region";
  ALTER TABLE "memberships" DROP COLUMN "birth_district";
  ALTER TABLE "officers" DROP COLUMN "birth_region";
  ALTER TABLE "officers" DROP COLUMN "birth_district";
  ALTER TABLE "volunteers" DROP COLUMN "birth_region";
  ALTER TABLE "volunteers" DROP COLUMN "birth_district";
  ALTER TABLE "student_orgs" DROP COLUMN "head_birth_date";
  ALTER TABLE "student_orgs" DROP COLUMN "head_birth_region";
  ALTER TABLE "student_orgs" DROP COLUMN "head_birth_district";`)
}
