import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** “Faol” bosqichi: faqat a’zo bo‘lgandan keyingi tadbirlar hisoblanadi. Savol-javob panelda o‘zgartirilgan bo‘lsa, unga tegilmaydi */
const ALMASH = [
  ['Faol: bir yil ichida Ittifoqning kamida 5 ta tadbirida qatnashish.', 'Faol: a’zo bo‘lgandan keyin bir yil ichida Ittifoqning kamida 5 ta tadbirida qatnashish. Avvalgi tadbirlar hisobga olinmaydi.', 'faqs_li_locales'],
  ['Ko‘pincha sabab shart hali bajarilmagani bo‘ladi. Masalan, “Faol” uchun 5 ta tadbir to‘lmagan.', 'Ko‘pincha sabab shart hali bajarilmagani bo‘ladi. Masalan, “Faol” uchun a’zo bo‘lgandan keyingi 5 ta tadbir to‘lmagan, avvalgi tadbirlar esa hisobga olinmaydi.', 'faqs_a_locales'],
] as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [eski, yangi, jadval] of ALMASH) await db.execute(sql`UPDATE ${sql.raw(`"${jadval}"`)} SET "t" = replace("t", ${eski}, ${yangi}) WHERE "t" LIKE ${`${eski}%`}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const [eski, yangi, jadval] of ALMASH) await db.execute(sql`UPDATE ${sql.raw(`"${jadval}"`)} SET "t" = replace("t", ${yangi}, ${eski}) WHERE "t" LIKE ${`${yangi}%`}`)
}
