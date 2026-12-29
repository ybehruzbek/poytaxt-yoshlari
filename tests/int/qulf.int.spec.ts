// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))

const { qulfdaYangila } = await import('@/lib/qulf')
const { db, drizzle } = await import('@/lib/tgchat/yozish')

describe('Bir vaqtdagi yozuvlar', () => {
  let id = 0
  beforeAll(async () => {
    const m = await (await db()).create({ collection: 'org-materials', data: { kind: 'elon', status: 'qoralama', place: 'Sinov tashkiloti' }, overrideAccess: true })
    id = m.id
  }, 60_000)
  afterAll(async () => void (id && (await (await db()).delete({ collection: 'org-materials', id, overrideAccess: true }))))

  it('avtomatik saqlash yuborilgan materialni qoralamaga qaytarmaydi', async () => {
    const d = await drizzle()
    for (let i = 0; i < 15; i++) {
      await d.execute(sql`UPDATE "org_materials" SET "status" = 'qoralama', "first_sent_at" = NULL WHERE "id" = ${id}`)
      await Promise.all([
        ...[1, 2, 3].map((n) => qulfdaYangila('org-materials', id, { title: `Matn ${i}.${n}` }, sql`"status" = 'qoralama'`)),
        d.execute(sql`UPDATE "org_materials" SET "status" = 'navbatda', "first_sent_at" = now() WHERE "id" = ${id} AND "status" = 'qoralama'`),
      ])
      const r = await d.execute(sql`SELECT "status"::text s, "first_sent_at" IS NOT NULL f FROM "org_materials" WHERE "id" = ${id}`)
      expect([r.rows[0].s, r.rows[0].f]).toEqual(['navbatda', true])
    }
    expect(await qulfdaYangila('org-materials', id, { title: 'Kech' }, sql`"status" = 'qoralama'`)).toBe(false)
  }, 60_000)
})
