import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { fioShakli } from '../lib/ism'

/** Eski yozuvlardagi ismlar bir xil ko‘rinishga keltiriladi (faqat harf kattaligi). Guvohnomada ism baribir bosh harflarda chiqadi, u o‘zgarmaydi */
const USTUN: Record<string, string[]> = {
  memberships: ['name', 'last_name', 'first_name', 'patronymic'],
  volunteers: ['name'],
  officers: ['name', 'last_name', 'first_name', 'patronymic'],
  level_requests: ['name'],
  appeals: ['name'],
}

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [jadval, ustunlar] of Object.entries(USTUN))
    for (const u of ustunlar) {
      const [t, c] = [sql.identifier(jadval), sql.identifier(u)]
      const r = await db.execute(sql`SELECT "id", ${c} AS v FROM ${t} WHERE ${c} IS NOT NULL`)
      for (const x of r.rows as { id: number; v: string }[]) {
        const y = fioShakli(x.v)
        if (y !== x.v) await db.execute(sql`UPDATE ${t} SET ${c} = ${y} WHERE "id" = ${x.id}`)
      }
    }
}

export async function down(_: MigrateDownArgs): Promise<void> {
  // qaytarilmaydi: avvalgi yozilishi saqlanmagan, ma’nosi o‘zgarmagan
}
