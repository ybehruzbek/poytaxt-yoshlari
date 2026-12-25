import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "azolik_sahifa" ADD COLUMN "obuna_shart" boolean DEFAULT true;
  ALTER TABLE "_azolik_sahifa_v" ADD COLUMN "version_obuna_shart" boolean DEFAULT true;`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "azolik_sahifa" DROP COLUMN "obuna_shart";
  ALTER TABLE "_azolik_sahifa_v" DROP COLUMN "version_obuna_shart";`)
}
