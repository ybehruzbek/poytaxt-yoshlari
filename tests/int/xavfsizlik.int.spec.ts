// @vitest-environment node
import { randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { qaytaUrin } from './qayta-urin'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))
vi.mock('next/server', async (asl) => ({ ...(await asl<object>()), after: () => {} }))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }))

const { bosqichAriza } = await import('@/app/(frontend)/actions/bosqich')
const { amaldagiAzo } = await import('@/lib/guvohnoma/amaldagi-azo')
const { bosqichHolat, ruxsatYoz } = await import('@/lib/guvohnoma/bosqich-ruxsat')
const { BOSQICH_YOPIQ } = await import('@/lib/guvohnoma/daraja')
const { parolYoz } = await import('@/lib/guvohnoma/kabinet')
const { parolTogri } = await import('@/lib/guvohnoma/kabinet-parol')
const { kirildi, kirishSorovi, urinish } = await import('@/lib/kirish-hisobi')
const { ochiqYozish } = await import('@/lib/rest-himoya')
const { db, drizzle } = await import('@/lib/tgchat/yozish')

const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const J = 'Xavfsizlik sinovi OTT'
const POCHTA = 'xavfsizlik-sinovi@example.com'
const KALIT = 'XavfsizlikSinoviKaliti_012345678'.slice(0, 32)
const tozala = async () => {
  await q(sql`DELETE FROM "level_requests" WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "memberships" WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "officers" WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "users" WHERE "email" = ${POCHTA}`)
  await q(sql`DELETE FROM "tg_links" WHERE "chat_id" IN (SELECT "id" FROM "tg_chats" WHERE "chat_id" IN ('9918801', '9918802'))`)
  await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN (SELECT "id" FROM "tg_chats" WHERE "chat_id" IN ('9918801', '9918802'))`)
  await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" IN ('9918801', '9918802')`)
}
const toz = () => qaytaUrin(tozala)
let egasi = 0
let begona = 0
beforeAll(async () => {
  await db()
  await toz()
  const chat = async (n: string) => Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "phone") VALUES (${n}, '+998900008801') RETURNING "id"`))[0].id)
  ;[egasi, begona] = [await chat('9918801'), await chat('9918802')]
  const azo = (raqam: string, token: string | null, x: { chat?: number; muddat?: string; bekor?: string; status?: string }) =>
    q(sql`INSERT INTO "memberships" ("status", "birth_year", "name", "phone", "place", "band", "level", "cert_no", "cert_token", "cert_issued_at", "cert_valid_until", "cert_revoked_at", "tg_chat_id")
      VALUES (${x.status ?? 'qabul'}, 2005, 'Sinov', '+998900008801', ${J}, 'talaba', 'azo', ${raqam}, ${token}, '2026-09-01', ${x.muddat ?? '2099-01-01'}, ${x.bekor ?? null}, ${x.chat ?? null})`)
  await azo('XAVF-1', KALIT, { chat: egasi })
  await azo('XAVF-2', null, { muddat: '2026-01-01' })
  await azo('XAVF-3', null, { bekor: '2026-10-01T00:00:00Z' })
  await azo('XAVF-4', null, { status: 'rad' })
}, 60_000)
afterAll(toz)

it('a’zolar soniga faqat amaldagi guvohnoma kiradi', async () => {
  expect((await q(sql`SELECT "cert_no" AS n FROM "memberships" WHERE "place" = ${J} AND ${amaldagiAzo()}`)).map((x) => x.n)).toEqual(['XAVF-1'])
  expect(Number((await q(sql`SELECT count(*) AS n FROM "memberships" m WHERE m."place" = ${J} AND ${amaldagiAzo('m')}`))[0].n)).toBe(1)
})

it('yetakchi parolining o‘qiladigan nusxasi saqlanmaydi, kirish ishlaydi', async () => {
  const id = Number((await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "appointed_at", "phone", "place", "kabinet_secret") VALUES ('qabul', 'yetakchi', 'Y', 'Y', 'Y', '2026-09-01', '+998900008801', ${J}, 'v1.eski') RETURNING "id"`))[0].id)
  await parolYoz(id, 'Bahor2027', true)
  const o = (await q(sql`SELECT "kabinet_secret" AS s, "kabinet_hash" AS h FROM "officers" WHERE "id" = ${id}`))[0]
  expect(o.s).toBeNull()
  expect(String(o.h)).not.toContain('Bahor2027')
  expect(await parolTogri('Bahor2027', String(o.h))).toBe(true)
})

describe('bosqichga ariza', () => {
  const ariza = (tgToken?: string) => {
    const fd = new FormData()
    fd.set('text', 'Beshta tadbirda qatnashdim, hammasini batafsil yozdim.')
    if (tgToken) fd.set('tgToken', tgToken)
    return bosqichAriza(KALIT, fd)
  }
  const soni = async () => Number((await q(sql`SELECT count(*) AS n FROM "level_requests" WHERE "place" = ${J}`))[0].n)
  const kalit = async (chat: number) => {
    const token = randomBytes(24).toString('base64url')
    await (await db()).create({ collection: 'tg-links', data: { token, chat, verifiedAt: new Date().toISOString() }, overrideAccess: true })
    return token
  }

  it('havolaning o‘zi yoki boshqa odamning Telegrami yetmaydi', async () => {
    for (const t of [undefined, 'x'.repeat(32), await kalit(begona)]) expect(await ariza(t)).toEqual({ ok: false, tasdiq: true, message: 'Guvohnomangiz bog‘langan Telegram hisobini tasdiqlang.' })
    expect(await soni()).toBe(0)
  }, 30_000)
  it('egasi Telegramini tasdiqlab ariza beradi, tasdiq bir marta ishlaydi', async () => {
    // Kengash arizani ochmaguncha qabul qilinmaydi va tasdiq sarflanmaydi
    const t = await kalit(egasi)
    expect(await ariza(t)).toEqual({ ok: false, message: BOSQICH_YOPIQ })
    const id = Number((await q(sql`SELECT "id" FROM "memberships" WHERE "cert_token" = ${KALIT}`))[0].id)
    expect(await ruxsatYoz([id], 'Sinov')).toHaveLength(1)
    expect(await ariza(t)).toEqual({ ok: true, message: 'Arizangiz qabul qilindi.' })
    expect(await soni()).toBe(1)
    expect((await bosqichHolat(id)).ruxsat).toBeNull() // bitta ruxsat — bitta ariza
    expect((await ariza(await kalit(egasi))).ok).toBe(false)
  }, 30_000)
})

describe('xato urinishlarning sutkalik hisobi', () => {
  const E = 'hisob-sinovi@example.com'
  it('bitta manzil faqat o‘zini yopadi, ko‘p manzildan terilsa, notanish manzillar yopiladi', () => {
    kirildi(E, 'tanish')
    const begona = Array.from({ length: 30 }, () => urinish(E, 'm0', true)).filter(Boolean)
    expect(begona).toHaveLength(20)
    expect(urinish(E, 'boshqa', true)).toBe(true)
    for (let m = 1; m < 40; m++) for (let i = 0; i < 20; i++) urinish(E, `m${m}`, true)
    expect(urinish(E, 'yangi', true)).toBe(false)
    expect(urinish(E, 'tanish', true)).toBe(true)
    kirildi(E, 'tanish')
    expect(urinish(E, 'yangi', true)).toBe(false)
  })
  it('soxta pochtalar oqimi haqiqiy hisobning sanog‘ini o‘chirmaydi', () => {
    for (let i = 0; i < 6000; i++) urinish(`soxta${i}@example.com`, 'm0', false)
    expect(urinish(E, 'yangi', true)).toBe(false)
  })
  it('sanalgan pochta va Payload oladigan pochta doim bitta', async () => {
    const shakl = (...l: [string, string][]) => l.reduce((f, [k, v]) => (f.append(k, v), f), new FormData())
    const o = (x: string) => JSON.stringify({ email: x, password: 'p' })
    const s = async (body: BodyInit, tur?: string) => {
      const r = await kirishSorovi(new Request('http://localhost/api/users/login', { method: 'POST', body, headers: tur ? { 'content-type': tur } : {} }))
      return r && [r.pochta, (await r.req.json()).email]
    }
    for (const x of [await s(shakl(['_payload', o(' Aa@b.uz ')])), await s(o('AA@b.uz'), 'application/json; charset=utf-8')]) expect(x).toEqual(['aa@b.uz', 'aa@b.uz'])
    expect(await s(shakl(['_payload', o('a@b.uz')], ['_payload', o('c@b.uz')]))).toBeNull()
    expect(await s(shakl(['_payload', o('a@b.uz')], ['email', 'c@b.uz']))).toBeNull()
    for (const t of ['text/plain', 'application/x-json', 'application/x-www-form-urlencoded']) expect(await s(o('a@b.uz'), t), t).toBeNull()
  })
})

describe('xodim kirishi', () => {
  const PAROL = 'ToGri-parol-2027'
  const kirish = async (email: string, password: string, ip: string) => {
    const p = await db()
    const f = ochiqYozish(async () => {
      try {
        await p.login({ collection: 'users', data: { email, password } })
        return Response.json({ ok: true })
      } catch (e) {
        return Response.json({ errors: [{ message: (e as Error).message }] }, { status: (e as { status?: number }).status ?? 500 })
      }
    })
    const r = await f(new Request('http://localhost/api/users/login', { method: 'POST', headers: { 'x-forwarded-for': ip, 'content-type': 'application/json', 'content-length': '50' }, body: JSON.stringify({ email, password }) }), { params: Promise.resolve({ slug: ['users', 'login'] }) })
    return { status: r.status, matn: await r.text() }
  }
  it('begona xato urinishlari hisobni yopmaydi, javob pochta borligini bildirmaydi', async () => {
    const p = await db()
    await p.create({ collection: 'users', data: { email: POCHTA, password: PAROL, name: 'Sinov', role: 'operator' } as never, overrideAccess: true })
    const xato = await Promise.all(Array.from({ length: 15 }, () => kirish(POCHTA, 'xato-parol-1', '203.0.113.7')))
    expect(new Set(xato.map((x) => x.status))).toEqual(new Set([401]))
    expect((await kirish(POCHTA, 'xato-parol-1', '203.0.113.7')).status).toBe(429)
    expect((await kirish(POCHTA, PAROL, '203.0.113.8')).status).toBe(200)
    const yoq = await kirish('yoq-odam@example.com', 'xato-parol-1', '203.0.113.9')
    await q(sql`UPDATE "users" SET "lock_until" = now() + interval '10 minutes' WHERE "email" = ${POCHTA}`)
    const yopiq = await kirish(POCHTA, PAROL, '203.0.113.9')
    expect(yopiq).toEqual(yoq)
    expect(yoq).toEqual(xato[0])
  }, 60_000)
})
