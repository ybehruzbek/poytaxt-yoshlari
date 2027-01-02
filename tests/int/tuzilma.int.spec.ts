// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const ID = 972500
const OTT = 'Tuzilma sinovi OTT'
const d = async () => (await import('@/lib/tgchat/yozish')).drizzle()
const baza = () => import('@/lib/tuzilma/baza')
const tozala = async () => {
  const x = await d()
  await x.execute(sql`DELETE FROM "student_org_members" WHERE "org_id" IN (SELECT "id" FROM "student_orgs" WHERE "place" = ${OTT})`)
  await x.execute(sql`DELETE FROM "student_orgs" WHERE "place" = ${OTT}`)
  await x.execute(sql`DELETE FROM "officers" WHERE "tg_chat_id" BETWEEN ${ID} AND ${ID + 9}`)
  await x.execute(sql`DELETE FROM "memberships" WHERE "tg_chat_id" BETWEEN ${ID} AND ${ID + 9}`)
  await x.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${ID} AND ${ID + 9}`)
}
const ochish = async (head: number, status = 'kengashda') => {
  const p = await (await import('@/lib/tgchat/yozish')).db()
  const { yangiKod, yangiToken } = await import('@/lib/guvohnoma/raqam')
  return (await p.create({ collection: 'student-orgs', data: { status: status as 'kengashda', name: '“Sinov” debat klubi', kalit: 'sinovdebat', kind: 'klub', direction: 'debat', scope: 'ott', place: OTT, goal: 'x', works: 'y', founded: 2024, size: 10, head, headName: 'Sinov', headRole: 'Rahbar', headSince: 2024, certToken: yangiToken(), certCode: yangiKod() }, overrideAccess: true })).id
}
const qosh = async (org: number, chat: number) => {
  const p = await (await import('@/lib/tgchat/yozish')).db()
  return (await p.create({ collection: 'student-org-members', data: { org, chat, key: `${org}:${chat}`, status: 'yangi', role: 'azo', lastName: 'Sinova', firstName: 'Malika' }, overrideAccess: true })).id
}

beforeAll(async () => {
  await (await import('@/lib/tgchat/yozish')).db()
  await tozala()
  const x = await d()
  for (const i of [0, 1, 2]) await x.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blocked") VALUES (${ID + i}, ${`${ID + i}`}, true)`)
  // 0 va 1 — amaldagi guvohnomasi bor, 2 — bekor qilingan
  for (const i of [0, 1, 2])
    await x.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_token", "cert_code", "cert_valid_until", "cert_revoked_at")
      VALUES (${`Sinova Malika ${i}`}, 'Malika', 'Sinova', '+998900000000', ${OTT}, '2026-01-01', 'yonalish', 'qabul', ${ID + i}, ${`SINOV-TZ-${i}`}, ${`sinov-tz-token-${i}`}, ${`sinov-tz-kod-${i}`}, '2099-01-01', ${i === 2 ? sql`now()` : sql`NULL`})`)
}, 60_000)
afterAll(tozala)

describe('talabalar tuzilmalari', () => {
  it('bir vaqtda ikki marta tasdiqlansa ham bitta raqam va bitta rahbar guvohnomasi beriladi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    const r = await Promise.all([b.royxatgaOl(id, 'Sinov'), b.royxatgaOl(id, 'Sinov')])
    expect(r.filter((x) => x.ok)).toHaveLength(1)
    expect((await b.tuzilmaOl(id))?.certNo).toMatch(/^T-20\d\d-\d{4}$/)
    const l = await b.azolarim(id)
    expect(l.map((m) => m.role)).toEqual(['rahbar'])
    expect(l[0].certNo).toMatch(/^TR-/)
  })
  it('guvohnomasi bekor qilingan odam rahbar ham, a’zo ham bo‘la olmaydi', async () => {
    const b = await baza()
    expect((await b.royxatgaOl(await ochish(ID + 2), 'Sinov')).ok).toBe(false)
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov')
    expect((await b.azoQabul((await b.tuzilmaOl(id))!, await qosh(id, ID + 2))).ok).toBe(false)
  })
  it('boshqa tuzilma arizasi qabul qilinmaydi, rahbar a’zolikdan chiqarilmaydi', async () => {
    const b = await baza()
    const [a, c] = [await ochish(ID), await ochish(ID)]
    await b.royxatgaOl(a, 'Sinov')
    await b.royxatgaOl(c, 'Sinov')
    const m = await qosh(a, ID + 1)
    expect((await b.azoQabul((await b.tuzilmaOl(c))!, m)).ok).toBe(false)
    expect((await b.azoQabul((await b.tuzilmaOl(a))!, m)).ok).toBe(true)
    const rahbar = (await b.azolarim(a)).find((x) => x.role === 'rahbar')!
    expect(await b.azoYop(rahbar, 'chiqdi', 'sabab')).toBe(false)
  })
  it('rahbar almashsa, avvalgisi a’zo bo‘lib qoladi; chiqarilgach QR kod bekor deb ko‘rsatadi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov')
    const m = await qosh(id, ID + 1)
    await b.azoQabul((await b.tuzilmaOl(id))!, m)
    expect((await b.rahbarQoy(id, m)).ok).toBe(true)
    const o = (await b.tuzilmaOl(id))!
    expect(b.idsi(o.head)).toBe(ID + 1)
    const l = await b.azolarim(id)
    expect(l.filter((x) => x.role === 'rahbar').map((x) => x.id)).toEqual([m])
    expect(l).toHaveLength(2)
    const k = l.find((x) => x.id === m)!.certCode!
    expect((await b.kodBoyicha(k))?.holat).toBe('haqiqiy')
    expect((await b.royxatdanChiqar(id, 'sabab', 'Sinov')).ok).toBe(true)
    expect((await b.kodBoyicha(k))?.holat).toBe('bekor')
    expect(await b.raqamBoyicha(o.certNo!)).toBeNull()
  })
  it('rahbar almashsa yoki Telegrami ko‘chsa, eski havola yopiladi; guvohnomasi bekor bo‘lgan odamning kartasi ham bekor', async () => {
    const b = await baza()
    const x = await d()
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov')
    const m = await qosh(id, ID + 1)
    await b.azoQabul((await b.tuzilmaOl(id))!, m)
    const t0 = (await b.tuzilmaOl(id))!.certToken
    await b.rahbarQoy(id, m)
    const t1 = (await b.tuzilmaOl(id))!.certToken
    expect(t1).not.toBe(t0)
    const kod = (await b.azoOl(m))!
    await x.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blocked") VALUES (${ID + 5}, ${`${ID + 5}`}, true)`)
    await (await import('@/lib/guvohnoma/takror')).tadbirlariniKochir(ID + 1, ID + 5)
    const o = (await b.tuzilmaOl(id))!
    expect(b.idsi(o.head)).toBe(ID + 5)
    expect(o.certToken).not.toBe(t1)
    const k = (await b.azoOl(m))!
    expect([b.idsi(k.chat), k.key]).toEqual([ID + 5, `${id}:${ID + 5}`])
    expect(k.certToken).not.toBe(kod.certToken)
    // yangi hisobda amaldagi guvohnoma yo‘q: karta haqiqiy deb ko‘rsatilmaydi
    expect((await b.kodBoyicha(k.certCode!))?.holat).toBe('bekor')
    await x.execute(sql`UPDATE "officers" SET "tg_chat_id" = ${ID + 5} WHERE "tg_chat_id" = ${ID + 1}`)
    expect((await b.kodBoyicha(k.certCode!))?.holat).toBe('haqiqiy')
    await x.execute(sql`UPDATE "officers" SET "tg_chat_id" = ${ID + 1} WHERE "tg_chat_id" = ${ID + 5}`)
  })
  it('nom kaliti qo‘shtirnoq va shakl so‘zini hisobga olmaydi, to‘liq nom to‘g‘ri tuziladi', async () => {
    const b = await baza()
    const t = await import('@/lib/tuzilma/tur')
    expect(b.nomKaliti('“Ochiq fikr” debat klubi')).toBe(b.nomKaliti('OCHIQ FIKR debat'))
    expect(t.toliqNomi({ name: 'KodLab', kind: 'loyiha' })).toBe('“KodLab” loyiha jamoasi')
    expect(t.toliqNomi({ name: '“Ochiq fikr” debat klubi', kind: 'klub' })).toBe('“Ochiq fikr” debat klubi')
    expect(t.ga('KodLab klub')).toBe('KodLab klubga')
  })
})
