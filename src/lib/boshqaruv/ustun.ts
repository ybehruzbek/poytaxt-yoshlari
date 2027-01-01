import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { drizzle } from '@/lib/tgchat/yozish'
import { umumiyTozala } from '@/lib/umumiy'

const JADVAL = { appeals: 'appeals', memberships: 'memberships', volunteers: 'volunteers', officers: 'officers', 'level-requests': 'level_requests', achievements: 'achievements', 'text-errors': 'text_errors' } as const
export type UstunJadvali = keyof typeof JADVAL
type Ustun = 'status' | 'note' | 'gender' | 'band' | 'type' | 'level'

/**
 * Bitta ustunni yozadi. Payload `update` hujjatni o‘qib, hamma maydonini qayta yozadi: ikki xodim bir vaqtda ishlasa,
 * keyingisi oldingisining o‘zgarishini (masalan, guvohnoma bekor qilinganini) o‘chirib yuborardi. `eski` berilsa, qiymat shu orada o‘zgarmagan bo‘lsagina yoziladi.
 */
export async function ustunYoz(slug: UstunJadvali, id: number, ustun: Ustun, qiymat: string | null, eski?: string): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE ${sql.identifier(JADVAL[slug])} SET ${sql.identifier(ustun)} = ${qiymat}, "updated_at" = now() WHERE "id" = ${id} ${eski === undefined ? sql`` : sql`AND ${sql.identifier(ustun)}::text = ${eski}`} RETURNING "id"`)
  umumiyTozala()
  return r.rows.length > 0
}
