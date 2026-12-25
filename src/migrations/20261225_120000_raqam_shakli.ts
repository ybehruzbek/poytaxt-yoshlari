import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/**
 * Avval kodsiz yozilgan raqamlar (+901234567, +0901234567) bitta shaklga keltiriladi: +998901234567.
 * Tanib bo‘lmaydigan raqamlarga tegilmaydi. A’zo va yetakchilar ismidagi apostroflar ham bir xil bo‘ladi (o‘ g‘ va tutuq).
 */
const OG = "([OoGg])['`\u00B4\u2019\u02BB\u02BC]"
const TUTUQ = "([A-FH-NP-Za-fh-np-z])['`\u00B4\u2018\u02BB\u02BC]([A-Za-z])"

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const t of ['memberships', 'appeals', 'volunteers', 'officers']) {
    const j = sql.identifier(t)
    await db.execute(sql`UPDATE ${j} SET "phone" = ${'+998'}::text || right("phone", 9) WHERE "phone" ~ ${'^\\+0?[0-9]{9}$'}`)
  }
  for (const t of ['memberships', 'officers'])
    for (const u of ['name', 'last_name', 'first_name', 'patronymic']) {
      const [j, k] = [sql.identifier(t), sql.identifier(u)]
      const yangi = sql`regexp_replace(regexp_replace(${k}, ${OG}, ${'\\1\u2018'}, 'g'), ${TUTUQ}, ${'\\1\u2019\\2'}, 'g')`
      await db.execute(sql`UPDATE ${j} SET ${k} = ${yangi} WHERE ${k} IS DISTINCT FROM ${yangi}`)
    }
}

export async function down(_: MigrateDownArgs): Promise<void> {
  // eski (har xil) shaklga qaytarilmaydi
}
