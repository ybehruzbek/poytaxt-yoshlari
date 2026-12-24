import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * “A’zo bo‘lish” sahifasidagi tartib matni onlayn ariza va guvohnomaga moslashtiriladi. Faqat boshlang‘ich matn
 * almashtiriladi: boshqaruv panelida tahrirlangan bosqichga tegilmaydi.
 */
type Qadam = { band: string | null; t: string; d: string }
const ESKI: Qadam[] = [
  { band: '4.1', t: 'Ariza taqdim etiladi', d: 'A’zolikka qabul qilinish uchun o‘qish yoki ish joyidagi Ittifoq boshlang‘ich tashkilotiga yozma ariza taqdim etiladi.' },
  { band: '4.4', t: 'Ariza ko‘rib chiqiladi', d: 'Ariza boshlang‘ich tashkilotning Umumiy yig‘ilishida, Kengash shakllantirilgan bo‘lsa — boshlang‘ich tashkilot Kengashining yig‘ilishida ko‘rib chiqiladi.' },
  { band: '4.5', t: 'Qaror qabul qilinadi', d: 'Boshlang‘ich tashkilotning a’zolikka qabul qilish to‘g‘risidagi qarori yakuniy hisoblanadi va Ittifoqning yuqori organlari tomonidan tasdiqlanish talab qilinmaydi.' },
]
const YANGI: Qadam[] = [
  { band: '4.1', t: 'Ariza yuboriladi', d: 'Saytda onlayn ariza to‘ldiriladi va Telegram hisobi tasdiqlanadi.' },
  { band: null, t: 'Guvohnoma beriladi', d: 'Ariza yuborilishi bilan a’zolik guvohnomasi shaxsiy sahifada ochiladi va Telegramga yuboriladi.' },
  { band: '4.4', t: 'A’zolik hisobga olinadi', d: 'O‘qish yoki ish joyidagi boshlang‘ich tashkilot Ustavga muvofiq a’zolikka qabul qilish va a’zolikdan chiqarish masalalarini ko‘rib chiqadi.' },
]

async function almashtir(db: MigrateUpArgs['db'], dan: Qadam[], ga: Qadam[]) {
  for (const [i, e] of dan.entries()) {
    const y = ga[i]
    await db.execute(sql`WITH l AS (
        UPDATE "azolik_sahifa_steps_locales" SET "t" = ${y.t}, "d" = ${y.d}
        WHERE "_locale" = 'uz' AND "t" = ${e.t} AND "d" = ${e.d} RETURNING "_parent_id")
      UPDATE "azolik_sahifa_steps" s SET "band" = ${y.band} FROM l WHERE s."id" = l."_parent_id"`)
  }
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await almashtir(db, ESKI, YANGI)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await almashtir(db, YANGI, ESKI)
}
