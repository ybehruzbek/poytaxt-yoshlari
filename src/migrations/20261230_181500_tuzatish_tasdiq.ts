import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** A’zoning har qanday o‘zgarishi endi Kengash tasdig‘idan o‘tadi: savol-javobdagi izoh shunga moslanadi. Xodim o‘zgartirgan matnga tegilmaydi */
const ESKI = 'O‘qish yoki ish joyi va elektron pochta darhol yangilanadi. Ism, tug‘ilgan sana va jins o‘zgarsa, ariza tasdiqlangach guvohnoma yangilanadi.'
const YANGI = 'O‘zgarishni Kengash ko‘rib chiqadi. Tasdiqlangach, yangilangan guvohnomangiz Telegramga keladi, raqami o‘zgarmaydi.'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`UPDATE "faqs_a_locales" SET "t" = ${YANGI} WHERE "_locale" = 'uz' AND "t" = ${ESKI}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`UPDATE "faqs_a_locales" SET "t" = ${ESKI} WHERE "_locale" = 'uz' AND "t" = ${YANGI}`)
}
