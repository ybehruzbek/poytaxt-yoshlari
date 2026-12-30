import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'

import { db, type Tx } from '@/lib/tgchat/yozish'

const JADVAL = { memberships: 'memberships', 'org-materials': 'org_materials', officers: 'officers' } as const

/**
 * Payload `update` yozuvni o‘qib, hamma maydonini qayta yozadi: shu orada boshqa amal o‘zgartirgan holat (masalan, bekor qilingan
 * guvohnoma) eskisiga qaytib qolishi mumkin. Shuning uchun qator avval qulflanadi, keyin yangilanadi. `shart` bajarilmasa — false.
 */
export async function qulfdaYangila(collection: keyof typeof JADVAL, id: number, data: Record<string, unknown>, shart: ReturnType<typeof sql> = sql`true`): Promise<boolean> {
  const payload = await db()
  const baza = payload.db as unknown as { beginTransaction: () => Promise<string | null>; commitTransaction: (id: string) => Promise<void>; rollbackTransaction: (id: string) => Promise<void>; sessions: Record<string, { db: Tx }> }
  const t = await baza.beginTransaction()
  if (!t) throw new Error('tranzaksiya ochilmadi')
  try {
    const r = await baza.sessions[t].db.execute(sql`SELECT "id" FROM ${sql.identifier(JADVAL[collection])} WHERE "id" = ${id} AND ${shart} FOR UPDATE`)
    if (r.rows.length) await payload.update({ collection, id, data: data as never, depth: 0, overrideAccess: true, req: { transactionID: t } as PayloadRequest })
    await baza.commitTransaction(t)
    return r.rows.length > 0
  } catch (e) {
    await baza.rollbackTransaction(t).catch(() => null)
    throw e
  }
}
