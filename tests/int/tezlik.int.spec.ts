// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { qaytaUrin } from './qayta-urin'

vi.mock('next/cache', () => ({ revalidatePath: () => undefined, revalidateTag: () => undefined, unstable_cache: (f: unknown) => f }))
const chizildi: string[] = []
vi.mock('@/lib/guvohnoma/chizish', () => {
  const f = (n: string) => ({ tur: 'image/webp', chiz: async (h: { m: { name: string } }) => (chizildi.push(`${n}:${h.m.name}`), await new Promise((r) => setTimeout(r, 30)), Buffer.from(`${n}:${h.m.name}`)) })
  return { FAYLLAR: { 'old.webp': f('old'), 'guvohnoma.pdf': f('pdf') } }
})
const ketgan: string[] = []
let kechikish = 0
let kanalXato: 'rad' | 'kutib' | null = null
let birga = 0
let engBirga = 0
process.env.TG_CHAT_BOT_TOKEN = `1:${'a'.repeat(30)}`
process.env.TG_BOT_TOKEN = `2:${'b'.repeat(30)}`
vi.stubGlobal('fetch', async (u: string, o: RequestInit) => {
  engBirga = Math.max(engBirga, ++birga)
  if (kechikish) await new Promise((r) => setTimeout(r, kechikish))
  birga--
  const b = o.body instanceof FormData ? Object.fromEntries(o.body.entries()) : JSON.parse(String(o.body))
  if (u.includes('/bot2:')) {
    if (kanalXato === 'kutib') throw Object.assign(new Error('timeout'), { name: 'TimeoutError' })
    if (kanalXato === 'rad') return new Response(JSON.stringify({ ok: false, description: 'Bad Request' }), { status: 400 })
  }
  ketgan.push(String(b.chat_id))
  return new Response(JSON.stringify({ ok: true, result: { message_id: ketgan.length } }))
})

const { chizilgan } = await import('@/lib/guvohnoma/chizilgan')
const { BIR_XIL, IZ_BOYI, IZ_ENI, izFarqi, qisqaIz, yaqinMi } = await import('@/lib/guvohnoma/surat-farqi')
const { umumiyOl, umumiyTozala } = await import('@/lib/umumiy')
const { suhbatBelgisi } = await import('@/lib/yetakchi/belgi')
const { taklifTarqat } = await import('@/lib/tadbir/xabar')
const { sendNewsToChannel } = await import('@/lib/tg/post')
const { rubrikalar, yangiliklar } = await import('@/lib/yangiliklar')
const { db, drizzle } = await import('@/lib/tgchat/yozish')
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows

describe('guvohnoma fayli bir marta chiziladi', () => {
  const h = (name: string, x = {}) => ({ tur: 'azo', m: { id: 1, name, certNo: '1', ...x } }) as never
  beforeEach(() => void (chizildi.length = 0))
  it('bir vaqtda so‘raganlar ham, keyin kelganlar ham bitta chizilganini oladi', async () => {
    const l = await Promise.all(Array.from({ length: 150 }, () => chizilgan(h('Ali'), 'old.webp')))
    expect(new Set(l.map(String))).toEqual(new Set(['old:Ali']))
    await chizilgan(h('Ali'), 'old.webp')
    expect(chizildi).toHaveLength(1)
  })
  it('ma’lumoti o‘zgarsa, eskisi chiqmaydi; fayllar va odamlar aralashmaydi', async () => {
    expect(String(await chizilgan(h('Vali'), 'old.webp'))).toBe('old:Vali')
    expect(String(await chizilgan(h('G‘ani'), 'old.webp'))).toBe('old:G‘ani')
    expect(String(await chizilgan(h('Vali'), 'guvohnoma.pdf'))).toBe('pdf:Vali')
    await chizilgan(h('Vali', { level: 'faol' }), 'old.webp')
    await chizilgan({ ...(h('Vali') as object), ru: { ism: null } } as never, 'old.webp')
    expect(chizildi).toHaveLength(5)
  })
})

it('PDF navbati cheklangan: ortig‘i rad etiladi, bo‘shagach yana qabul qilinadi', async () => {
  const { NavbatTola, pdfda } = await import('@/lib/guvohnoma/navbat')
  const r = await Promise.allSettled(Array.from({ length: 60 }, () => pdfda(async () => 1)))
  expect(r.filter((x) => x.status === 'fulfilled')).toHaveLength(40)
  expect(r.filter((x) => x.status === 'rejected').every((x) => x.reason instanceof NavbatTola)).toBe(true)
  expect(await pdfda(async () => 2)).toBe(2)
  await expect(pdfda(async () => Promise.reject(new Error('x')))).rejects.toThrow('x')
  expect(await pdfda(async () => 3)).toBe(3)
})

describe('surat solishtirish', () => {
  const n = IZ_ENI * IZ_BOYI
  const surat = (u: number) => Uint8Array.from({ length: n }, (_, i) => Math.max(0, Math.min(255, 128 + 90 * Math.sin(i / 7 + u) + 30 * Math.cos(i * u))))
  // yorug‘ligi joy-joyida har xil, haqiqiy suratlardek silliq dog‘lar
  const portret = (u: number) => {
    const t = (x: number) => Math.abs(Math.sin(x * 12.9898 + u * 78.233) * 43758.5453) % 1
    return Uint8Array.from({ length: n }, (_, i) => 60 + 150 * t(Math.floor((i % IZ_ENI) / 8) + 10 * Math.floor(i / IZ_ENI / 8)))
  }
  it('tez saralash bir xil suratni hech qachon tushirib qoldirmaydi', () => {
    let mos = 0
    let otgan = 0
    for (let u = 1; u < 400; u++) {
      const a = surat(u)
      // shovqin va bir katakkacha siljish
      for (const [s, k] of [[0, 0], [1, 2], [IZ_ENI, 3], [-1, 5], [0, 9]]) {
        const b = Uint8Array.from(a, (_, i) => Math.max(0, Math.min(255, (a[i + s] ?? a[i]) + ((i * 7 + u) % (2 * k + 1)) - k)))
        if (izFarqi(a, b, BIR_XIL) <= BIR_XIL) {
          mos++
          expect(yaqinMi(qisqaIz(a)!, qisqaIz(b)!)).toBe(true)
        }
      }
      if (yaqinMi(qisqaIz(portret(u))!, qisqaIz(portret(u + 1000))!)) otgan++
    }
    expect(mos).toBeGreaterThan(800)
    expect(otgan).toBeLessThan(40) // boshqa suratlarning deyarli hammasi darhol chiqib ketadi
  })
})

it('xodimlar ro‘yxati birga hisoblanadi, o‘zgarish bo‘lsa darhol yangilanadi', async () => {
  let n = 0
  const ol = () => umumiyOl('sinov', 2000, async () => ++n)
  expect(await Promise.all([ol(), ol(), ol()])).toEqual([1, 1, 1])
  umumiyTozala()
  expect(await ol()).toBe(2)
  await expect(umumiyOl('xato', 2000, async () => Promise.reject(new Error('x')))).rejects.toThrow()
  expect(await umumiyOl('xato', 2000, async () => 5)).toBe(5)
})

describe('baza bilan', () => {
  const J = 'Tezlik sinovi OTT'
  const CH = Array.from({ length: 24 }, (_, i) => `99177${String(i).padStart(2, '0')}`)
  const chatlar = sql`(SELECT "id" FROM "tg_chats" WHERE "chat_id" LIKE '99177%')`
  const toz = () => qaytaUrin(async () => {
    await q(sql`DELETE FROM "meet_people" WHERE "chat_id" IN ${chatlar}`)
    await q(sql`DELETE FROM "meets" WHERE "title" = ${J}`)
    await q(sql`DELETE FROM "leader_messages" WHERE "thread_id" IN (SELECT "id" FROM "leader_threads" WHERE "place" = ${J})`)
    await q(sql`DELETE FROM "leader_threads" WHERE "place" = ${J}`)
    await q(sql`DELETE FROM "memberships" WHERE "place" = ${J}`)
    await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN ${chatlar}`)
    await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" LIKE '99177%'`)
    await q(sql`DELETE FROM "tg_notices" WHERE "key" IN (SELECT 'kanal:' || "id" FROM "news" WHERE "slug" LIKE 'tezlik-sinovi-%')`)
    await q(sql`DELETE FROM "news" WHERE "slug" LIKE 'tezlik-sinovi-%'`)
  })
  const ids: number[] = []
  beforeAll(async () => {
    await db()
    await toz()
    for (const c of CH) ids.push(Number((await q(sql`INSERT INTO "tg_chats" ("chat_id") VALUES (${c}) RETURNING "id"`))[0].id))
  })
  afterAll(toz)

  it('tadbir taklifi yonma-yon ketadi, har kimga bir marta, qayta chaqirilganda faqat qolganiga', async () => {
    for (const [i, c] of ids.entries()) await q(sql`INSERT INTO "memberships" ("status", "name", "birth_year", "phone", "place", "cert_no", "cert_valid_until", "tg_chat_id") VALUES ('qabul', 'T', 2005, ${`+9989000${CH[i]}`}, ${J}, ${`TEZ-${i}`}, '2099-01-01', ${c})`)
    const p = await db()
    const t = await p.create({ collection: 'meets', data: { title: J, start: new Date(Date.now() + 86_400_000).toISOString(), end: new Date(Date.now() + 90_000_000).toISOString(), place: 'Zal', audience: 'tashkilot', places: [J], status: 'ochiq', secret: 'x'.repeat(24), inviteAt: new Date().toISOString() } as never, overrideAccess: true })
    ketgan.length = 0
    engBirga = 0
    kechikish = 400
    await Promise.all([taklifTarqat(t.id), taklifTarqat(t.id)])
    kechikish = 0
    const bizga = () => ketgan.filter((c) => c.startsWith('99177'))
    expect(bizga().sort()).toEqual([...CH].sort())
    expect(engBirga).toBeGreaterThan(1)
    await q(sql`UPDATE "meets" SET "invite_done" = false WHERE "id" = ${t.id}`)
    await q(sql`UPDATE "meet_people" SET "sent" = '' WHERE "meet_id" = ${t.id} AND "chat_id" = ${ids[3]}`)
    await taklifTarqat(t.id)
    expect(bizga()).toHaveLength(CH.length + 1)
  }, 30_000)

  it('yozishma belgisi faqat yangilik bo‘lganda o‘zgaradi, begona yetakchiga berilmaydi', async () => {
    const id = Number((await q(sql`INSERT INTO "leader_threads" ("kind", "place", "leader_chat_id", "chat_id", "name", "status") VALUES ('xabar', ${J}, ${ids[0]}, ${ids[1]}, 'A', 'jarayonda') RETURNING "id"`))[0].id)
    const y = (c: number, place = J) => ({ place, tgChat: c }) as never
    const b = await suhbatBelgisi(y(ids[0]), id)
    await q(sql`UPDATE "leader_threads" SET "unread" = 3, "updated_at" = now() WHERE "id" = ${id}`)
    expect(await suhbatBelgisi(y(ids[0]), id)).toBe(b)
    await q(sql`INSERT INTO "leader_messages" ("thread_id", "dir", "text") VALUES (${id}, 'azo', 'salom')`)
    const b2 = await suhbatBelgisi(y(ids[0]), id)
    expect(b2).not.toBe(b)
    await q(sql`UPDATE "leader_messages" SET "failed" = true, "updated_at" = now() + interval '1 second' WHERE "thread_id" = ${id}`)
    expect(await suhbatBelgisi(y(ids[0]), id)).not.toBe(b2)
    expect(await suhbatBelgisi(y(ids[2]), id)).toBe('')
    expect(await suhbatBelgisi(y(ids[0], 'Boshqa OTT'), id)).toBe('')
  })

  const yangilik = async (n: number, sana: string) => {
    const id = Number((await q(sql`INSERT INTO "news" ("slug", "category", "kind", "published_at", "_status") VALUES (${`tezlik-sinovi-${n}`}, 'maqola', 'yangilik', ${sana}::timestamptz, 'published') RETURNING "id"`))[0].id)
    await q(sql`INSERT INTO "news_locales" ("_parent_id", "_locale", "title", "excerpt") VALUES (${id}, 'uz', 'Tezlik sinovi', 'Qisqa mazmun')`)
    return id
  }
  it('kanalga post bir marta chiqadi: band qilingan yoki natijasi noma’lum bo‘lsa, taymer qaytarmaydi', async () => {
    const p = await db()
    const ol = (id: number) => q(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${`kanal:${id}`}`)
    const a = await yangilik(1, '2026-12-31')
    kanalXato = 'rad'
    expect((await sendNewsToChannel(p, a)).ok).toBe(false)
    expect(await ol(a)).toHaveLength(0) // rad etilgan: qayta urinish mumkin
    kanalXato = 'kutib'
    expect((await sendNewsToChannel(p, a)).ok).toBe(false)
    expect(await ol(a)).toHaveLength(1)
    kanalXato = null
    expect(JSON.stringify(await sendNewsToChannel(p, a))).toContain('natijasi noma’lum')
    expect((await sendNewsToChannel(p, a, true)).ok).toBe(false) // 10 daqiqa o‘tmagan
    await q(sql`UPDATE "tg_notices" SET "created_at" = now() - interval '11 minutes' WHERE "key" = ${`kanal:${a}`}`)
    expect((await sendNewsToChannel(p, a)).ok).toBe(false)
    expect((await sendNewsToChannel(p, a, true)).ok).toBe(true)
  })
  it('yangiliklar bo‘lak-bo‘lak keladi: takror ham, tushib qolgani ham yo‘q', async () => {
    for (let i = 10; i < 45; i++) await yangilik(i, '2026-12-30')
    const jami = (await rubrikalar()).find((r) => r.k === 'maqola')!.n
    const l: number[] = []
    for (let dan = 0; dan < jami; dan += 30) l.push(...(await yangiliklar({ locale: 'uz', turkum: 'maqola', dan })).map((x) => x.id))
    expect(new Set(l).size).toBe(jami)
    expect(l).toHaveLength(jami)
  })
})
