// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { raqamOl } = await import('@/lib/guvohnoma/lavozim')
const { yangiRahbarRaqam, yangiRaqam } = await import('@/lib/guvohnoma/raqam')
const { db, drizzle } = await import('@/lib/tgchat/yozish')
const { up } = await import('@/migrations/20261230_020000_rahbar_raqamlari')

const YIL = 2098
const tozala = async () => (await drizzle()).execute(sql`DELETE FROM "cert_counters" WHERE "year" % 10000 = ${YIL}`)

it('login: raqam har xil yozilsa ham taniladi', () => {
  for (const x of ['Y-2026-0001', ' y-2026-0001 ', 'y–2026–0001', 'Y - 2026 - 0001']) expect(raqamOl(x), x).toBe('Y-2026-0001')
  for (const x of ['2026-00296', 'V-2026-0003', 'YK-2026-0001', 'FK-2026-0001', 'FYK-2026-0001', 'HK-2026-0001']) expect(raqamOl(x)).toBe(x)
  for (const x of ['', 'X-2026-0001', 'Y2026', "Y-2026-0001'--"]) expect(raqamOl(x), x).toBeNull()
})

it('har bir faoliyat turi alohida 1 dan sanaladi, bir vaqtda ham takrorlanmaydi', async () => {
  await tozala()
  const p = await db()
  try {
    const y = await Promise.all(Array.from({ length: 12 }, () => yangiRahbarRaqam(p, 'yetakchi', YIL)))
    expect([...y].sort()).toEqual(Array.from({ length: 12 }, (_, i) => `Y-${YIL}-${String(i + 1).padStart(4, '0')}`))
    expect(await Promise.all((['yonalish', 'fakultet', 'fakyonalish', 'hududiy'] as const).map((x) => yangiRahbarRaqam(p, x, YIL)))).toEqual([`YK-${YIL}-0001`, `FK-${YIL}-0001`, `FYK-${YIL}-0001`, `HK-${YIL}-0001`])
    expect(await yangiRaqam(p, YIL)).toBe(`${YIL}-00001`)
  } finally {
    await tozala()
  }
}, 40_000)

it('berilgan eski raqamlar yangi ro‘yxatga o‘tadi, a’zolarniki o‘zgarmaydi', async () => {
  const QAYTAR = new Error('qaytar')
  await expect(
    (await drizzle()).transaction(async (tx) => {
      const q = async (s: ReturnType<typeof sql>) => (await tx.execute(s)).rows as Record<string, unknown>[]
      const azo = async () => (await q(sql`SELECT md5(coalesce(string_agg("cert_no", ',' ORDER BY "id"), '')) h FROM "memberships"`))[0].h
      const oldin = await azo()
      await q(sql`UPDATE "officers" SET "cert_no" = NULL`)
      const ids = (await q(sql`SELECT "id" FROM "officers" ORDER BY "id" LIMIT 4`)).map((r) => r.id)
      expect(ids.length).toBe(4)
      for (const [i, [post, no]] of [['yetakchi', '2098-00296'], ['fakultet', '2098-00302'], ['yetakchi', '2098-00310'], ['yonalish', '2098-00311']].entries()) await q(sql`UPDATE "officers" SET "post" = ${post}::"enum_officers_post", "cert_no" = ${no} WHERE "id" = ${ids[i]}`)
      for (let i = 0; i < 2; i++) await up({ db: tx } as never) // ikkinchi marta hech narsa o‘zgarmaydi
      expect((await q(sql`SELECT "cert_no" c FROM "officers" WHERE "cert_no" IS NOT NULL ORDER BY "id"`)).map((r) => r.c)).toEqual(['Y-2098-0001', 'FK-2098-0001', 'Y-2098-0002', 'YK-2098-0001'])
      expect((await q(sql`SELECT "year"::int y, "last"::int l FROM "cert_counters" WHERE "year" % 10000 = 2098 ORDER BY 1`)).map((r) => [r.y, r.l])).toEqual([[22098, 2], [32098, 1], [42098, 1]])
      expect(await azo()).toBe(oldin)
      throw QAYTAR
    }),
  ).rejects.toBe(QAYTAR)
}, 40_000)
