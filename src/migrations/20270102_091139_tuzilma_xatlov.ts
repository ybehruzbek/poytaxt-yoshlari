import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "student_org_invites" ADD COLUMN "yetakchi_javob" varchar;
  ALTER TABLE "student_org_invites" ADD COLUMN "yetakchi_ismi" varchar;
  ALTER TABLE "student_org_invites" ADD COLUMN "yetakchi_at" timestamp(3) with time zone;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "student_org_invites" DROP COLUMN "yetakchi_javob";
  ALTER TABLE "student_org_invites" DROP COLUMN "yetakchi_ismi";
  ALTER TABLE "student_org_invites" DROP COLUMN "yetakchi_at";`)
}
