import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Ro‘yxatda yo‘qligi uchun qo‘lda yozilgan “Ichki ishlar vazirligi akademiyasi” rasmiy nomiga keltiriladi. Faqat guvohnomasi hali berilmagan arizalar */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`UPDATE "memberships" SET "place" = 'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi', "region" = 'Toshkent shahri', "updated_at" = now()
    WHERE lower("place") = 'ichki ishlar vazirligi akademiyasi' AND "cert_no" IS NULL AND "status" = 'tekshir'`)
}

export async function down(): Promise<void> {
  // nom tuzatishi qaytarilmaydi
}
