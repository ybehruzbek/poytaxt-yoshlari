// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))
let sid = 'tg-sinov'
vi.mock('payload', async (asl) => {
  const p = await asl<typeof import('payload')>()
  return { ...p, getPayload: async (o: Parameters<typeof p.getPayload>[0]) => new Proxy(await p.getPayload(o), { get: (t, k) => (k === 'auth' ? async () => ({ user: { id: 1, role: 'admin', collection: 'users', _sid: sid } }) : Reflect.get(t, k)) }) }
})
const { ochirish, ochiqOqish, ochiqYozish } = await import('@/lib/rest-himoya')
const { db } = await import('@/lib/tgchat/yozish')

describe('Qoidalar REST orqali ham amal qiladi', () => {
  const ok = async () => new Response('ok')
  const sorov = (yol: string, h: Record<string, string> = {}) => [new Request(`http://localhost/api/${yol}`, { headers: { cookie: 'payload-token=x', ...h } }), { params: Promise.resolve({ slug: yol.split('/') }) }] as const
  const holat = async (f: typeof ochirish, yol: string, h?: Record<string, string>) => (await f(ok)(...sorov(yol, h))).status

  it('bot ichidagi parolsiz sessiya o‘chira olmaydi va shaxsiy ro‘yxatni ko‘chirmaydi', async () => {
    sid = 'tg-sinov'
    expect(await holat(ochirish, 'news/1')).toBe(403)
    for (const y of ['memberships', 'officers/5', 'volunteers', 'appeals', 'level-requests', 'users', 'tg-messages']) expect(await holat(ochiqOqish, y), y).toBe(403)
    expect(await holat(ochiqYozish, 'memberships', { 'x-payload-http-method-override': 'GET' })).toBe(403)
    // ish uchun kerakligi ochiq: fayl, sayt qidiruvi, sessiyani uzaytirish
    for (const y of ['membership-photos/file/a.webp', 'news', 'users/me']) expect(await holat(ochiqOqish, y), y).toBe(200)
    expect(await holat(ochiqYozish, 'users/refresh-token')).toBe(200)
  })
  it('parol bilan kirgan administratorga to‘siq yo‘q', async () => {
    sid = 'abc'
    expect(await holat(ochirish, 'news/1')).toBe(200)
    expect(await holat(ochiqOqish, 'memberships')).toBe(200)
  })

  let id = 0
  const muharrir = (elonVakolat: boolean) => ({ id: 1, role: 'muharrir', collection: 'users', elonVakolat, _sid: 'abc' }) as never
  beforeAll(async () => {
    id = (await (await db()).create({ collection: 'news', data: { title: 'Vakolat sinovi', slug: `vakolat-sinovi-${Date.now()}`, category: 'boshlangich', publishedAt: '2026-01-01T00:00:00.000Z', org: 'Sinov tashkiloti', _status: 'draft' } as never, draft: true, locale: 'uz', overrideAccess: true })).id
  }, 60_000)
  afterAll(async () => void (id && (await (await db()).delete({ collection: 'news', id, overrideAccess: true }))))
  it('tashkilot yangiligini vakolatsiz muharrir chiqara va ola olmaydi, tashkilotini ham o‘zgartira olmaydi', async () => {
    const p = await db()
    const yoz = (data: object, v: boolean, context = {}) => p.update({ collection: 'news', id, data: data as never, draft: true, locale: 'uz', user: muharrir(v), overrideAccess: false, context })
    for (const s of ['draft', 'published']) await expect(yoz({ _status: s }, false), s).rejects.toMatchObject({ status: 403 })
    await yoz({ title: 'Qoralama', org: null }, false, { qoralama: true })
    const x = await p.findByID({ collection: 'news', id, draft: true, overrideAccess: true })
    expect([x.title, x.org]).toEqual(['Qoralama', 'Sinov tashkiloti'])
    await yoz({ title: 'Vakolatli' }, true)
  }, 60_000)
  it('tashkilotning fotoalbomi va videosi ham shu qoidada', async () => {
    const p = await db()
    for (const [collection, data] of [['videos', { title: 'Sinov video', youtubeId: 'hSJUcwB0qUM', org: 'Sinov tashkiloti' }], ['videos', { title: 'Kengash videosi', youtubeId: 'hSJUcwB0qUM' }]] as const) {
      const d = await p.create({ collection, data: data as never, locale: 'uz', overrideAccess: true })
      const yoz = (v: boolean) => p.update({ collection, id: d.id, data: { title: 'O‘zgardi', org: 'Boshqa' } as never, locale: 'uz', user: muharrir(v), overrideAccess: false })
      try {
        if ('org' in data) await expect(yoz(false)).rejects.toMatchObject({ status: 403 })
        else await yoz(false)
        const x = (await yoz(true)) as { title: string; org?: string | null }
        expect([x.title, x.org ?? null]).toEqual(['O‘zgardi', 'org' in data ? 'Sinov tashkiloti' : null])
      } finally {
        await p.delete({ collection, id: d.id, overrideAccess: true })
      }
    }
    for (const s of ['albums', 'videos'] as const) expect(p.collections[s].config.hooks.beforeChange.length).toBeGreaterThan(0)
  }, 60_000)
})
