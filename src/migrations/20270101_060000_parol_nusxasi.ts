import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Yetakchi parollarining qaytariladigan nusxasi o‘chiriladi. Kirish xesh bilan tekshiriladi, shuning uchun hech kimning paroli o‘zgarmaydi */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`UPDATE "officers" SET "kabinet_secret" = NULL WHERE "kabinet_secret" IS NOT NULL;`)
}

export async function down(): Promise<void> {}
