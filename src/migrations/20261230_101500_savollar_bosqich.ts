import { type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Atama bitta: a’zolikda “daraja” emas, “bosqich” (2026-12-30 qarori). Faqat savol-javoblardagi aynan shu jumlalar almashadi */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql.raw(String.raw`DO $s$
DECLARE x record;
BEGIN
  FOR x IN SELECT * FROM (VALUES
      ('faqs_locales', 'q', 'Darajamni qanday oshiraman?', 'Bosqichimni qanday oshiraman?'),
      ('faqs_locales', 'q', 'Darajani oshirish arizam nega rad etildi?', 'Bosqichni oshirish arizam nega rad etildi?'),
      ('faqs_locales', 'oxiri', 'Daraja Kengash qarori bilan beriladi.', 'Bosqich Kengash qarori bilan beriladi.'),
      ('faqs_a_locales', 't', 'darajangizni oshirasiz', 'bosqichingizni oshirasiz'),
      ('faqs_a_locales', 't', 'Darajalar ketma-ket beriladi:', 'Bosqichlar ketma-ket beriladi:')) v(jadval, ustun, eski, yangi) LOOP
    EXECUTE format('UPDATE %I SET %I = replace(%I, $1, $2) WHERE _locale = ''uz'' AND %I LIKE ''%%'' || $1 || ''%%''', x.jadval, x.ustun, x.ustun, x.ustun) USING x.eski, x.yangi;
  END LOOP;
  -- odamlar “daraja” deb ham so‘raydi: bot bu yozilishlarni ham taniydi
  UPDATE "faqs" SET "sorash" = "sorash" || E'\nDarajamni qanday oshiraman', "updated_at" = now() WHERE "slug" = 'darajani-oshirish' AND "sorash" NOT LIKE '%Darajamni qanday oshiraman%';
  UPDATE "faqs" SET "sorash" = "sorash" || E'\nDarajani oshirish arizam nega rad etildi', "updated_at" = now() WHERE "slug" = 'daraja-arizasi-rad' AND "sorash" NOT LIKE '%Darajani oshirish arizam%';
END $s$;`))
}

export async function down(): Promise<void> {
  // matn tuzatishi qaytarilmaydi
}
