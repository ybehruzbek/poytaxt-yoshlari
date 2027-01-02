// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { faollik } from '@/lib/tuzilma/faollik'
import { ga, toliqNomi } from '@/lib/tuzilma/tur'

vi.mock('server-only', () => ({}))

const ID = 972500
const OTT = 'Tuzilma sinovi OTT'
const d = async () => (await import('@/lib/tgchat/yozish')).drizzle()
const baza = () => import('@/lib/tuzilma/baza')
const tozala = async () => {
  const x = await d()
  await x.execute(sql`DELETE FROM "student_org_news" WHERE "org_id" IN (SELECT "id" FROM "student_orgs" WHERE "place" = ${OTT})`)
  await x.execute(sql`DELETE FROM "student_orgs" WHERE "place" = ${OTT}`)
  await x.execute(sql`DELETE FROM "officers" WHERE "tg_chat_id" BETWEEN ${ID} AND ${ID + 9}`)
  await x.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${ID} AND ${ID + 9}`)
}
const ochish = async (head: number) => {
  const p = await (await import('@/lib/tgchat/yozish')).db()
  const { yangiKod, yangiToken } = await import('@/lib/guvohnoma/raqam')
  return (await p.create({ collection: 'student-orgs', data: { status: 'kengashda', leaderView: 'doimiy', leaderName: 'Sinov', leaderAt: new Date().toISOString(), name: '“Sinov” debat klubi', kalit: 'sinovdebat', kind: 'klub', direction: 'debat', scope: 'ott', place: OTT, goal: 'x', works: [], founded: 2024, size: 10, head, headName: 'Sinov', headRole: 'Rahbar', headSince: 2024, certToken: yangiToken(), certCode: yangiKod() }, overrideAccess: true })).id
}

beforeAll(async () => {
  await (await import('@/lib/tgchat/yozish')).db()
  await tozala()
  const x = await d()
  for (const i of [0, 1, 2, 5]) await x.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blocked") VALUES (${ID + i}, ${`${ID + i}`}, true)`)
  // 0 va 1 — amaldagi guvohnomasi bor, 2 — bekor qilingan
  for (const i of [0, 1, 2])
    await x.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_token", "cert_code", "cert_valid_until", "cert_revoked_at")
      VALUES (${`Sinova Malika ${i}`}, 'Malika', 'Sinova', '+998900000000', ${OTT}, '2026-01-01', 'yonalish', 'qabul', ${ID + i}, ${`SINOV-TZ-${i}`}, ${`sinov-tz-token-${i}`}, ${`sinov-tz-kod-${i}`}, '2099-01-01', ${i === 2 ? sql`now()` : sql`NULL`})`)
}, 60_000)
afterAll(tozala)

describe('talabalar tuzilmalari reyestri', () => {
  it('bir vaqtda ikki marta tasdiqlansa ham bitta raqam beriladi, Ittifoq a’zosi bo‘lmagan rahbar ham ro‘yxatdan o‘tadi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    const r = await Promise.all([b.royxatgaOl(id, 'Sinov', true), b.royxatgaOl(id, 'Sinov', true)])
    expect(r.filter((x) => x.ok)).toHaveLength(1)
    expect((await b.tuzilmaOl(id))?.certNo).toMatch(/^T-20\d\d-\d{4}$/)
    expect((await b.royxatgaOl(await ochish(ID + 5), 'Sinov', true)).ok).toBe(true)
    // guvohnomasi bekor qilingan odam a’zo bo‘lmagan bilan bir xil emas
    expect((await b.royxatgaOl(await ochish(ID + 2), 'Sinov', true)).ok).toBe(false)
  })
  it('yetakchi tasdig‘isiz guvohnoma berilmaydi', async () => {
    const b = await baza()
    const x = await d()
    const id = await ochish(ID)
    // yetakchi tizimda hali ro‘yxatdan o‘tmagan: Kengash uning o‘rniga tasdiqlamaydi, ariza kutadi
    await x.execute(sql`UPDATE "student_orgs" SET "leader_at" = NULL, "leader_view" = NULL WHERE "id" = ${id}`)
    expect((await b.royxatgaOl(id, 'Sinov', true)).message).toContain('hali ro‘yxatdan o‘tmagan')
    expect(await b.keyingiBosqich({ scope: 'ott', place: OTT })).toMatchObject({ status: 'yetakchida', y: null })
    // bir nechta tashkilotni qamragan tuzilmani Kengash o‘zi tekshiradi
    expect(await b.keyingiBosqich({ scope: 'shahar' })).toMatchObject({ status: 'kengashda' })
    await x.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "phone", "place", "appointed_at", "post", "status", "cert_no", "cert_token", "cert_code", "cert_valid_until") VALUES ('Sinova Yetakchi', 'Yetakchi', 'Sinova', '+998900000000', ${OTT}, '2026-01-01', 'yetakchi', 'qabul', 'SINOV-TZ-Y', 'sinov-tz-token-y', 'sinov-tz-kod-y', '2099-01-01')`)
    // yetakchi bor: Kengash uni chetlab o‘ta olmaydi
    expect((await b.royxatgaOl(id, 'Sinov', true)).message).toContain('Sinova Yetakchi')
    await x.execute(sql`UPDATE "student_orgs" SET "leader_view" = 'qogozda', "leader_at" = now() WHERE "id" = ${id}`)
    expect((await b.royxatgaOl(id, 'Sinov', true)).ok).toBe(false)
    await x.execute(sql`UPDATE "student_orgs" SET "leader_view" = 'doimiy' WHERE "id" = ${id}`)
    // ariza qayta yuborilgan: eski xulosa qoladi, lekin tasdiq o‘rniga o‘tmaydi
    await x.execute(sql`UPDATE "student_orgs" SET "leader_at" = NULL WHERE "id" = ${id}`)
    expect((await b.royxatgaOl(id, 'Sinov', true)).ok).toBe(false)
    await x.execute(sql`UPDATE "student_orgs" SET "leader_at" = now() WHERE "id" = ${id}`)
    expect((await b.royxatgaOl(id, 'Sinov')).ok).toBe(true)
    await x.execute(sql`DELETE FROM "officers" WHERE "cert_no" = 'SINOV-TZ-Y'`)
  })
  it('har bir tur va yo‘nalish bitta toifaga tushadi', async () => {
    const { TOIFA, toifasi, YONALISH } = await import('@/lib/tuzilma/tur')
    for (const y of YONALISH) if (y.v !== 'boshqa') expect(TOIFA.filter((t) => (t.yon as readonly string[]).includes(y.v)), y.v).toHaveLength(1)
    expect(toifasi({ kind: 'kengash', direction: 'sport' }).v).toBe('kengash')
    expect(toifasi({ kind: 'klub', direction: 'kitob' }).v).toBe('kitob')
    expect(toifasi({ kind: 'sport', direction: '' }).v).toBe('sport')
    expect(toifasi({ kind: '', direction: '' }).v).toBe('boshqa')
  })
  it('yangilikni faqat o‘z tashkiloti yetakchisi yoki Kengash hal qiladi, ikki marta hal qilinmaydi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov', true)
    const p = await (await import('@/lib/tgchat/yozish')).db()
    const n = (await p.create({ collection: 'student-org-news', data: { org: id, status: 'kutmoqda', title: 'Sinov yangiligi', text: 'x', day: '2026-12-01' }, overrideAccess: true })).id
    expect(await b.yangiliklari(id)).toHaveLength(0)
    expect((await b.yangilikQaror(n, true, '', 'Yetakchi', 'Boshqa OTT')).ok).toBe(false)
    expect((await b.yangilikQaror(n, true, '', 'Yetakchi', OTT)).ok).toBe(true)
    expect((await b.yangilikQaror(n, true, '', 'Kengash')).ok).toBe(false)
    expect(await b.yangiliklari(id)).toHaveLength(1)
    expect((await b.yangilikQaror(n, false, 'Sinov sababi', 'Kengash')).ok).toBe(true)
    expect(await b.yangiliklari(id)).toHaveLength(0)
  })
  it('rahbar almashsa yoki Telegrami ko‘chsa, eski guvohnoma havolasi yopiladi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov', true)
    const t0 = (await b.tuzilmaOl(id))!.certToken
    expect((await b.rahbarQoy(id, 'SINOV-TZ-2')).ok).toBe(false)
    // a’zo bo‘lmagan kishi botda tasdiqlangan telefoni bilan topiladi, ismi yozilishi shart
    await (await d()).execute(sql`UPDATE "tg_chats" SET "phone" = '+998900972505' WHERE "id" = ${ID + 5}`)
    expect((await b.rahbarQoy(id, '+998 90 097 25 05')).ok).toBe(false)
    await (await d()).execute(sql`UPDATE "student_orgs" SET "head_study" = 'eski', "head_about" = 'eski' WHERE "id" = ${id}`)
    expect((await b.rahbarQoy(id, '+998 90 097 25 05', 'Sinov Yangi')).ok).toBe(true)
    expect(await b.tuzilmaOl(id)).toMatchObject({ headName: 'Sinov Yangi', headPhone: '+998900972505', headStudy: null, headAbout: null })
    expect((await b.rahbarQoy(id, 'sinov-tz-1')).ok).toBe(true)
    const o = (await b.tuzilmaOl(id))!
    expect(b.idsi(o.head)).toBe(ID + 1)
    expect(o.certToken).not.toBe(t0)
    await (await import('@/lib/guvohnoma/takror')).tadbirlariniKochir(ID + 1, ID + 5)
    const k = (await b.tuzilmaOl(id))!
    expect(b.idsi(k.head)).toBe(ID + 5)
    expect(k.certToken).not.toBe(o.certToken)
  })
  it('ro‘yxatdan chiqarilgach QR kod bekor deb ko‘rsatadi va sahifasi ochilmaydi', async () => {
    const b = await baza()
    const id = await ochish(ID)
    await b.royxatgaOl(id, 'Sinov', true)
    const o = (await b.tuzilmaOl(id))!
    expect((await b.kodBoyicha(o.certCode))?.holat).toBe('haqiqiy')
    expect((await b.royxatdanChiqar(id, 'sabab', 'Sinov')).ok).toBe(true)
    expect((await b.kodBoyicha(o.certCode))?.holat).toBe('bekor')
    expect(await b.raqamBoyicha(o.certNo!)).toBeNull()
  })
  it('nom kaliti qo‘shtirnoq va shakl so‘zini hisobga olmaydi, to‘liq nom to‘g‘ri tuziladi', async () => {
    const b = await baza()
    expect(b.nomKaliti('“Ochiq fikr” debat klubi')).toBe(b.nomKaliti('OCHIQ FIKR debat'))
    expect(toliqNomi({ name: 'KodLab', kind: 'loyiha' })).toBe('“KodLab” loyiha jamoasi')
    expect(toliqNomi({ name: '“Ochiq fikr” debat klubi', kind: 'klub' })).toBe('“Ochiq fikr” debat klubi')
    for (const [a, b] of [['"Chess Club"', '“Chess Club”'], ['"Mushoira klubi"', '“Mushoira klubi”'], [',, Munozara"', '“Munozara” klubi'], ['Zakovat klubi.', 'Zakovat klubi'], ['Hand Made', '“Hand Made” klubi'], ['"Medforum"', '“Medforum”']] as const) expect(toliqNomi({ name: a, kind: 'klub' })).toBe(b)
    expect(ga('KodLab klub')).toBe('KodLab klubga')
  })
})

describe('faollik bahosi', () => {
  const B = '2027-01-02'
  const ish = (oy: string, soni = 60, link = 'https://t.me/x/1') => ({ t: 'Turnir', oy, soni, link })
  const zor = { works: [ish('2026-12'), ish('2026-10'), ish('2026-05')], size: 40, often: 'Har hafta', founded: 2023, leaderView: 'doimiy', team: [1, 2, 3].map((i) => ({ n: `Sinov ${i}`, v: 'Koordinator' })) }
  it('haqiqatan ishlaydigan tuzilma 100 ball oladi', () => expect(faollik(zor, B)).toMatchObject({ ball: 100, daraja: 'faol' }))
  it('4 kishi bilan ochib qo‘yilgani “nomiga” bo‘lib chiqadi, a’zolar sonini ko‘p yozish yordam bermaydi', () => {
    expect(faollik({ works: [{ t: 'Ochilish', oy: '2025-02', soni: 4, link: '' }], size: 4, often: 'Tadbirga qarab', founded: 2025 }, B).daraja).toBe('nomiga')
    expect(faollik({ works: [{ t: 'Ochilish', oy: '2025-02', soni: 4, link: '' }], size: 900, often: 'Har hafta', founded: 2025 }, B).daraja).toBe('nomiga')
  })
  it('yetakchi “faqat qog‘ozda” desa, baho 15 dan oshmaydi; yetakchisiz joyda uning xulosasi hisobga olinmaydi', () => {
    expect(faollik({ ...zor, leaderView: 'qogozda' }, B)).toMatchObject({ ball: 15, daraja: 'nomiga' })
    expect(faollik({ ...zor, leaderView: null }, B).ball).toBe(100)
  })
  it('kelajakdagi sana hisobga olinmaydi, shu yil ochilgani hali baholanmaydi', () => {
    expect(faollik({ works: [ish('2027-05')], size: 5, founded: 2024 }, B).daraja).toBe('nomiga')
    expect(faollik({ works: [], size: 5, founded: 2027 }, B).daraja).toBe('yangi')
    expect(faollik({ works: [], size: 500, founded: 2020 }, B).daraja).toBe('malumotsiz')
  })
})
