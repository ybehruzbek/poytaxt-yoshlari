// @vitest-environment node
import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { REST_POST } from '@payloadcms/next/routes'
import { getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, expect, it, vi } from 'vitest'

import { qaytaUrin } from './qayta-urin'

vi.mock('server-only', () => ({}))
vi.mock('next/cache', () => ({ revalidatePath: () => {}, revalidateTag: () => {}, unstable_cache: (f: unknown) => f }))
vi.mock('next/server', async (asl) => ({ ...(await asl<object>()), after: () => {} }))
vi.mock('next/headers', () => ({ headers: async () => new Headers(), cookies: async () => ({ get: () => undefined, set: () => {}, delete: () => {} }) }))
const xabar: string[] = []
let ulangan = true
vi.mock('@/lib/tgchat/api', async (asl) => ({
  ...(await asl<object>()),
  tg: async (_: string, b: { text: string }) => {
    if (!ulangan) throw new Error('aloqa yo‘q')
    xabar.push(b.text)
  },
}))

const { zaxiraYasa } = await import('@/lib/ikki-bosqich')
const { ochiqYozish } = await import('@/lib/rest-himoya')
const { drizzle } = await import('@/lib/tgchat/yozish')

const POCHTA = 'ikki-bosqich-sinovi@example.com'
const PAROL = 'Sinov-parol-2027'
const TG = '9919901'
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const toz = () => qaytaUrin(async () => void (await q(sql`DELETE FROM "users" WHERE "email" = ${POCHTA}`)))
const POST = ochiqYozish(REST_POST(config) as never)
let n = 0
/** Har bir so‘rov alohida manzildan: manzil chegarasi sinovga aralashmaydi */
const yubor = (slug: string[], body: unknown, h: Record<string, string> = {}, yol = slug.join('/')) =>
  POST(new Request(`http://localhost:3110/api/${yol}`, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': '200', 'x-forwarded-for': `10.9.${(++n >> 8) & 255}.${n & 255}`, ...h }, body: JSON.stringify(body) }), { params: Promise.resolve({ slug }) })
const kir = (h?: Record<string, string>) => yubor(['users', 'login'], { email: POCHTA, password: PAROL }, h)
const tasdiq = (id: string, kod: string, eslab = false) => yubor(['users', 'login-tasdiq'], { id, kod, eslab })
const kod = () => /<code>(\d{6})<\/code>/.exec(xabar.at(-1) ?? '')![1]
const boshqa = (k: string) => String((Number(k) + 1) % 1_000_000).padStart(6, '0')
const sessiyalar = async () => Number((await q(sql`SELECT count(*) AS n FROM "users_sessions" WHERE "_parent_id" = ${id}`))[0].n)
const qadam = async () => ((await (await kir()).json()) as { ikki: { id: string; yuborildi: boolean } }).ikki
let id = 0
let kodlar: string[] = []

beforeAll(async () => {
  const payload = await getPayload({ config })
  await toz()
  await payload.create({ collection: 'users', data: { name: 'Sinov', email: POCHTA, role: 'admin', password: PAROL }, overrideAccess: true })
}, 60_000)
// har bir sinov yangi xodim raqami bilan: kod so‘rash chegarasi hisob bo‘yicha sanaladi
beforeEach(async () => {
  xabar.length = 0
  ulangan = true
  id = Number((await q(sql`UPDATE "users" SET "id" = nextval('users_id_seq'), "tg_id" = ${TG}, "tg_ikki" = NULL WHERE "email" = ${POCHTA} RETURNING "id"`).catch(async () => {
    await q(sql`DELETE FROM "users_sessions" WHERE "_parent_id" IN (SELECT "id" FROM "users" WHERE "email" = ${POCHTA})`)
    return q(sql`UPDATE "users" SET "id" = nextval('users_id_seq'), "tg_id" = ${TG}, "tg_ikki" = NULL WHERE "email" = ${POCHTA} RETURNING "id"`)
  }))[0].id)
  const z = zaxiraYasa(id)
  kodlar = z.kodlar
  await q(sql`DELETE FROM "users_sessions" WHERE "_parent_id" = ${id}`)
  await q(sql`UPDATE "users" SET "tg_ikki" = ${JSON.stringify({ at: new Date().toISOString(), zaxira: z.xeshlar })}::jsonb WHERE "id" = ${id}`)
})
afterAll(toz)

it('yoqilmagan hisobda kirish avvalgidek', async () => {
  await q(sql`UPDATE "users" SET "tg_ikki" = NULL WHERE "id" = ${id}`)
  const r = await kir()
  expect(r.status).toBe(200)
  expect(r.headers.get('set-cookie')).toMatch(/payload-token=/)
})

it('to‘g‘ri parolning o‘zi sessiya bermaydi, kod bilan kiriladi va kod bir marta ishlaydi', async () => {
  const r = await kir()
  expect(r.status).toBe(403)
  expect(r.headers.get('set-cookie')).toBeNull()
  const t = await r.text()
  expect(t).not.toContain(kod())
  expect(t).not.toMatch(/"token"/)
  expect(await sessiyalar()).toBe(0)
  const s = JSON.parse(t).ikki.id as string
  expect((await tasdiq(s, boshqa(kod()))).status).toBe(401)
  const k = await tasdiq(s, kod())
  expect(k.status).toBe(200)
  const c = k.headers.getSetCookie()
  expect(c).toHaveLength(1)
  const u = await (await getPayload({ config })).auth({ headers: new Headers({ authorization: `JWT ${c[0].split(';')[0].split('=')[1]}` }) })
  expect(u.user?.id).toBe(id)
  expect((u.user as unknown as { _sid: string })._sid).not.toMatch(/^tg-/)
  expect((await tasdiq(s, kod())).status).toBe(410)
})

it('besh marta xato yozilgach to‘g‘ri kod ham o‘tmaydi', async () => {
  const { id: s } = await qadam()
  const holat = []
  for (let i = 0; i < 5; i++) holat.push((await tasdiq(s, boshqa(kod()))).status)
  expect(holat).toEqual([401, 401, 401, 401, 410])
  expect((await tasdiq(s, kod())).status).toBe(410)
  expect(await sessiyalar()).toBe(0)
})

it('bir vaqtda yuborilgan to‘g‘ri kod faqat bitta sessiya ochadi', async () => {
  const { id: s } = await qadam()
  const r = await Promise.all([1, 2, 3].map(() => tasdiq(s, kod())))
  expect(r.filter((x) => x.status === 200)).toHaveLength(1)
  expect(await sessiyalar()).toBe(1)
})

it('Telegram ishlamasa zaxira kod bilan kiriladi, u ikkinchi marta ishlamaydi', async () => {
  ulangan = false
  const a = await qadam()
  expect(a.yuborildi).toBe(false)
  expect((await tasdiq(a.id, kodlar[0].toLowerCase())).status).toBe(200)
  ulangan = true
  const b = await qadam()
  expect((await tasdiq(b.id, kodlar[0])).status).toBe(401)
  expect((await tasdiq(b.id, kodlar[1])).status).toBe(200)
  expect(xabar.at(-1)).toContain('Qolgan zaxira kodlar soni: 6')
})

it('eslab qolingan qurilmada kod so‘ralmaydi, parol almashsa yana so‘raladi', async () => {
  const { id: s } = await qadam()
  const c = (await tasdiq(s, kod(), true)).headers.getSetCookie()
  expect(c).toHaveLength(2)
  const cookie = c[1].split(';')[0]
  expect((await kir({ cookie })).status).toBe(200)
  // imzo boshqa muddat, boshqa xodim yoki o‘zgartirilgan imzo bilan o‘tmaydi
  const [raqam, tugash, imzo] = cookie.split('=')[1].split('.')
  expect((await kir({ cookie: `yk_qurilma=${raqam}.${Number(tugash) + 1}.${imzo}` })).status).toBe(403)
  expect((await kir({ cookie: `yk_qurilma=${raqam}.${tugash}.${imzo.slice(0, -2)}AA` })).status).toBe(403)
  await q(sql`UPDATE "users" SET "salt" = "salt" || '0' WHERE "id" = ${id}`)
  const { qurilmaTanish } = await import('@/lib/ikki-bosqich')
  const payload = await getPayload({ config })
  const x = (await payload.db.findOne({ collection: 'users', where: { id: { equals: id } } })) as never
  expect(qurilmaTanish(payload.secret, x, cookie)).toBe(false)
  await q(sql`UPDATE "users" SET "salt" = left("salt", -1) WHERE "id" = ${id}`)
})

it('boshqa yozilishdagi manzil va eski panel shakli to‘siqni chetlab o‘tmaydi', async () => {
  for (const r of [
    await yubor(['users', 'login'], { email: POCHTA, password: PAROL }, {}, 'users/%6Cogin'),
    await yubor(['users', 'LOGIN'], { email: POCHTA, password: PAROL }),
    await yubor(['users', 'x'], { email: POCHTA, password: PAROL }, {}, 'users/login'),
    await yubor(['users', 'login', ''], { email: POCHTA, password: PAROL }, {}, 'users/login/'),
  ]) {
    expect(r.status).not.toBe(200)
    expect(r.headers.get('set-cookie')).toBeNull()
  }
  const f = new FormData()
  f.set('_payload', JSON.stringify({ email: POCHTA, password: PAROL }))
  const eski = await POST(new Request('http://localhost:3110/api/users/login', { method: 'POST', headers: { 'x-forwarded-for': '10.8.0.1', 'content-length': '300' }, body: f }), { params: Promise.resolve({ slug: ['users', 'login'] }) })
  expect(eski.status).toBe(403)
  expect(await eski.text()).toContain('boshqaruv')
  expect(await sessiyalar()).toBe(0)
})

it('kod ko‘p so‘ralsa to‘xtatiladi; Telegram uzilgan bo‘lsa, kod bilan ham kirilmaydi', async () => {
  const { id: s } = await qadam()
  const k = kod()
  await q(sql`UPDATE "users" SET "tg_id" = NULL WHERE "id" = ${id}`)
  expect((await tasdiq(s, k)).status).toBe(410)
  await q(sql`UPDATE "users" SET "tg_id" = ${TG} WHERE "id" = ${id}`)
  for (let i = 0; i < 4; i++) expect((await kir()).status).toBe(403)
  expect((await kir()).status).toBe(429)
})

it('o‘zi parol almashtirsa himoya qoladi, administrator parol bersa Telegram bilan birga o‘chadi', async () => {
  const payload = await getPayload({ config })
  const ol = async () => (await q(sql`SELECT "tg_id" IS NOT NULL AS t, "tg_ikki" IS NOT NULL AS i FROM "users" WHERE "id" = ${id}`))[0]
  await payload.update({ collection: 'users', id, data: { password: PAROL }, overrideAccess: true, context: { tgQolsin: true } })
  expect(await ol()).toEqual({ t: true, i: true })
  await payload.update({ collection: 'users', id, data: { password: PAROL }, overrideAccess: true })
  expect(await ol()).toEqual({ t: false, i: false })
})

it('pochta orqali tiklash yopiq va himoyani o‘chirmaydi', async () => {
  const payload = await getPayload({ config })
  for (const s of ['forgot-password', 'reset-password', 'Reset-Password']) expect((await yubor(['users', s], { email: POCHTA, token: 'x', password: PAROL })).status).toBe(403)
  await q(sql`UPDATE "users" SET "reset_password_token" = 'ikki-sinov-kaliti', "reset_password_expiration" = now() + interval '1 hour' WHERE "id" = ${id}`)
  await payload.resetPassword({ collection: 'users', data: { token: 'ikki-sinov-kaliti', password: PAROL }, overrideAccess: true }).catch(() => null)
  expect((await q(sql`SELECT "tg_id" IS NOT NULL AS t, "tg_ikki" IS NOT NULL AS i FROM "users" WHERE "id" = ${id}`))[0]).toEqual({ t: true, i: true })
})

it('ochiq qolgan panelda parolsiz Telegram uzilmaydi va himoya o‘chmaydi', async () => {
  const { xodimNomidan } = await import('@/lib/boshqaruv/auth')
  const { telegramUz } = await import('@/lib/boshqaruv/telegram-actions')
  const { ikkiOchir } = await import('@/lib/boshqaruv/ikki-actions')
  const men = (sid: string) => ({ id, email: POCHTA, role: 'admin', tgId: TG, _sid: sid }) as never
  const holat = async () => (await q(sql`SELECT "tg_ikki" IS NOT NULL AS i FROM "users" WHERE "id" = ${id}`))[0].i
  for (const f of [() => telegramUz(), () => telegramUz(undefined, 'xato-parol-1'), () => ikkiOchir('xato-parol-1')]) expect((await xodimNomidan(men('brauzer'), f)).ok).toBe(false)
  for (const f of [() => telegramUz(undefined, PAROL), () => ikkiOchir(PAROL)]) expect((await xodimNomidan(men('tg-bot'), f)).ok).toBe(false)
  // boshqa administratorning ochiq qolgan paneli ham parolsiz o‘chira olmaydi
  const boshqaAdmin = { id: id + 1_000_000, email: 'yoq-admin@example.com', role: 'admin', _sid: 'brauzer' } as never
  expect((await xodimNomidan(boshqaAdmin, () => telegramUz(id))).ok).toBe(false)
  expect(await holat()).toBe(true)
  expect((await xodimNomidan(men('brauzer'), () => telegramUz(undefined, PAROL))).ok).toBe(true)
  expect(await holat()).toBe(false)
})
