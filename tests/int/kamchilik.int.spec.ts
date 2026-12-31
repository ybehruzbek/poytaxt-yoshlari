// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import type { PayloadRequest } from 'payload'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))
vi.mock('@/lib/boshqaruv/auth', async () => ({ getPayloadClient: (await import('@/lib/tgchat/yozish')).db, getUser: async () => null, telegramSessiya: async () => false }))

const { db, drizzle } = await import('@/lib/tgchat/yozish')
const { bugungiIshlar } = await import('@/lib/boshqaruv/bugun')
const { kutSharti } = await import('@/lib/boshqaruv/inbox')
const { getCounts } = await import('@/lib/boshqaruv/counts')
const { suhbat, suhbatlar, suhbatlarSonlari, suhbatSonlari } = await import('@/lib/boshqaruv/suhbat')
const { qulfdaYangila } = await import('@/lib/qulf')
const { buYil } = await import('@/lib/guvohnoma/muddat')
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows

describe('31-dekabr auditi', () => {
  let chat = 0
  const toz = async () => {
    await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN (SELECT "id" FROM "tg_chats" WHERE "chat_id" = '990661')`)
    await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" = '990661'`)
  }
  beforeAll(async () => {
    await toz()
    chat = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "name", "last_at", "kut_at") VALUES ('990661', 'Audit suhbati', now(), now()) RETURNING "id"`))[0].id)
    await q(sql`INSERT INTO "tg_messages" ("chat_id", "dir", "text", "created_at") VALUES (${chat}, 'in', 'Birinchi savol', now() - interval '2 minutes'), (${chat}, 'in', 'Oxirgi savol', now() - interval '1 minute'), (${chat}, 'in', '/start', now()), (${chat}, 'out', 'Avtomatik xabar', now())`)
  }, 60_000)
  afterAll(toz)

  it('operator yozishma va arizalarni REST orqali ko‘chira olmaydi, faylni ochadi', async () => {
    const p = await db()
    const user = { id: 1, role: 'operator', collection: 'users' }
    const oqiladi = async (slug: string, pathname: string, u: object = user) => (p.collections[slug as 'users'].config.access.read as (a: unknown) => unknown)({ req: { user: u, pathname } as unknown as PayloadRequest })
    for (const s of ['tg-chats', 'tg-messages', 'memberships', 'volunteers', 'appeals', 'achievements', 'level-requests', 'membership-photos', 'appeal-files']) expect(await oqiladi(s, `/api/${s}`), s).toBe(false)
    for (const s of ['membership-photos', 'appeal-files']) expect(await oqiladi(s, `/api/${s}/file/a.webp`), s).toBe(true)
    expect(await oqiladi('tg-messages', '/api/tg-messages', { ...user, role: 'admin' })).toBe(false)
  })

  it('bosh sahifadagi koordinator arizalari soni ro‘yxat bilan bir xil', async () => {
    const bor = (await (await db()).count({ collection: 'officers', where: { and: [kutSharti('officers'), { post: { not_equals: 'yetakchi' } }] }, overrideAccess: true })).totalDocs
    const l = await bugungiIshlar('admin')
    expect(l.find((x) => x.kalit === 'koo')?.n ?? 0).toBe(bor)
    const c = await getCounts('admin')
    expect((l.find((x) => x.kalit === 'koo')?.n ?? 0) + (l.find((x) => x.kalit === 'yet')?.n ?? 0)).toBe(c.officers)
    expect(l.find((x) => x.kalit === 'mur')?.n ?? 0).toBe(c.appeals)
  })

  it('suhbatlar: bitta so‘rov avvalgi ikki so‘rov bilan bir xil javob beradi', async () => {
    for (const o of [{ tur: 'kut' as const }, { tur: 'ochiq' as const }, { q: 'Audit suhbati' }, { q: 'bunaqa odam yo‘q' }]) {
      const [a, b, c] = await Promise.all([suhbatlarSonlari(o), suhbatlar(o), suhbatSonlari(o)])
      expect(a.royxat).toEqual(b)
      expect(a.son).toEqual(c)
    }
  })

  it('ro‘yxatda odamning oxirgi savoli, bitta suhbat ham xuddi shu qatorni beradi', async () => {
    const x = (await suhbatlar({ q: 'Audit suhbati' })).find((y) => y.id === chat)
    expect(x?.oxirgi).toBe('Oxirgi savol')
    const s = await suhbat(chat, false)
    expect(s?.suhbat).toMatchObject({ id: chat, kutmoqda: x!.kutmoqda, savol: true, mavzu: x!.mavzu })
  })

  it('keyingi sahifa takrorlanmaydi', async () => {
    const [bir, ikki] = [await suhbatlar({ tur: 'ochiq', son: 3 }), await suhbatlar({ tur: 'ochiq', son: 3, otkaz: 3 })]
    expect(ikki.some((x) => bir.some((y) => y.id === x.id))).toBe(false)
  })

  it('oldindan tekshiruv rad etsa, yozuv o‘zgarmaydi', async () => {
    const p = await db()
    const m = await p.create({ collection: 'org-materials', data: { kind: 'elon', status: 'qoralama', place: 'Sinov tashkiloti', title: 'Eski' }, overrideAccess: true })
    try {
      expect(await qulfdaYangila('org-materials', m.id, { title: 'Yangi' }, sql`true`, async () => false)).toBe(false)
      expect((await p.findByID({ collection: 'org-materials', id: m.id, overrideAccess: true })).title).toBe('Eski')
      expect(await qulfdaYangila('org-materials', m.id, { title: 'Yangi' }, sql`true`, async () => true)).toBe(true)
    } finally {
      await p.delete({ collection: 'org-materials', id: m.id, overrideAccess: true })
    }
  })

  it('yil Toshkent vaqti bilan almashadi', () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T18:59:00Z') })
    expect(buYil()).toBe(2026)
    vi.setSystemTime(new Date('2026-12-31T19:00:00Z'))
    expect(buYil()).toBe(2027)
    vi.useRealTimers()
  })
})
