import { type MigrateDownArgs, type MigrateUpArgs, sql } from '@payloadcms/db-postgres'

/** Universitetga 2026-yil 2-oktabrdagi Farmon bilan Nizomiy Ganjaviy nomi berilgan. Faqat aynan eski nom almashadi; o‘tgan yangilik va tadbir matnlariga tegilmaydi */
const ESKI = 'Nizomiy nomidagi O‘zbekiston milliy pedagogika universiteti'
const YANGI = 'Nizomiy Ganjaviy nomidagi O‘zbekiston milliy pedagogika universiteti'
const JADVAL = [['otts_locales', 'otm'], ['memberships', 'place'], ['volunteers', 'place'], ['officers', 'place'], ['level_requests', 'place']] as const

export async function up({ db }: MigrateUpArgs): Promise<void> {
  for (const [j, u] of JADVAL) await db.execute(sql`UPDATE ${sql.identifier(j)} SET ${sql.identifier(u)} = ${YANGI} WHERE ${sql.identifier(u)} = ${ESKI}`)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  for (const [j, u] of JADVAL) await db.execute(sql`UPDATE ${sql.identifier(j)} SET ${sql.identifier(u)} = ${ESKI} WHERE ${sql.identifier(u)} = ${YANGI}`)
}
