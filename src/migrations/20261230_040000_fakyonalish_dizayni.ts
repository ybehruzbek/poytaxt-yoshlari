import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Fakultet yo‘nalish koordinatori guvohnomasi alohida dizaynga o‘tdi: Telegramga yuborilgan eski ko‘rinishdagi nusxalar belgilanadi, bot yangisini yuboradi (lib/tgchat/raqam-almashdi.ts) */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
  UPDATE "tg_messages" m SET "by" = 'dizayn:' || o."cert_no" FROM "officers" o
  WHERE o."post" = 'fakyonalish' AND o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND m."chat_id" = o."tg_chat_id" AND m."dir" = 'out'
    AND m."file_name" IN ('guvohnoma-' || o."cert_no" || '.jpg', 'guvohnoma-' || o."cert_no" || '.pdf', 'guvohnoma-' || o."cert_no" || '-A4.pdf', 'stories-' || o."cert_no" || '.jpg');`)
}

/** Belgilar bir marta ishlatiladi, qaytariladigan narsa yo‘q */
export async function down(): Promise<void> {}
