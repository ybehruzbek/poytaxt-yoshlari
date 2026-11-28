import { MigrateDownArgs, MigrateUpArgs, sql } from '@payloadcms/db-postgres'

import { bazadaHavolalar } from '../lib/havolalar'

/**
 * Telegram'dan olingan yangiliklarda havolalar oddiy matn bo'lib qolgan (https://…, @kanal, sayt.uz, e-pochta).
 * Bir martalik: yangilik matnlari va versiyalaridagi shunday manzillar bosiladigan havolaga aylantiriladi
 * (src/lib/havolalar.ts). Takror ishga tushsa ham zarar yo'q — havola ichidagi matnga tegilmaydi.
 */
export async function up({ db, payload }: MigrateUpArgs): Promise<void> {
  const query = async (q: string, params: unknown[] = []) => {
    const parts = q.split(/\$\d+/)
    const chunks = parts.flatMap((p, i) => (i < params.length ? [sql.raw(p), sql`${params[i]}`] : [sql.raw(p)]))
    const res = (await db.execute(sql.join(chunks))) as unknown as { rows: Record<string, unknown>[] }
    return res.rows
  }
  const r = await bazadaHavolalar(query)
  for (const [t, x] of Object.entries(r)) payload.logger.info(`[havolalar] ${t}: ${x.yozuv} ta yozuvda ${x.havola} ta havola bosiladigan qilindi`)
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('[havolalar] orqaga qaytarilmaydi — zaxira nusxadan tiklang')
}
