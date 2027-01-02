// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { bugunSana } from '@/lib/guvohnoma/muddat'

vi.mock('server-only', () => ({}))

const BOSH = 972000
const kun = (n: number) => bugunSana(new Date(Date.now() + n * 86_400_000))
const dr = async () => (await import('@/lib/tgchat/yozish')).drizzle()
const R = () => import('@/lib/guvohnoma/bosqich-ruxsat')
const tozala = async () => {
  const d = await dr()
  const oraliq = sql`BETWEEN ${BOSH} AND ${BOSH + 99}`
  await d.execute(sql`DELETE FROM "level_requests" WHERE "member_id" ${oraliq}`)
  await d.execute(sql`DELETE FROM "achievements" WHERE "chat_id" ${oraliq}`)
  await d.execute(sql`DELETE FROM "meet_people" WHERE "meet_id" ${oraliq}`)
  await d.execute(sql`DELETE FROM "meets" WHERE "id" ${oraliq}`)
  for (const t of ['officers', 'memberships', 'tg_chats']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "id" ${oraliq}`)
}
/** Yonma-yon ketayotgan tabrik sinovlari bu odamlarni oluvchi deb sanamasin: hisobi bloklangan qilib yoziladi. n-odam: a’zoligi, bosqichi va nechta tadbirga kelgani (tadbirlar kechadan orqaga, har kuni bittadan) */
async function odam(n: number, { level = 'azo', berilgan = kun(-60), tadbir = 0, rahbar = false, levelAt = null as string | null, qayta = false } = {}) {
  const d = await dr()
  const id = BOSH + n
  await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "name", "blocked") VALUES (${id}, ${String(id)}, ${`Sinov ${n}`}, true) ON CONFLICT DO NOTHING`)
  await d.execute(sql`INSERT INTO "memberships" ("id", "name", "last_name", "first_name", "birth_year", "place", "phone", "status", "level", "level_at", "tg_chat_id", "cert_no", "cert_token", "cert_issued_at", "cert_valid_until", "cert_reissue", "cert_revoked_at")
    VALUES (${id}, ${`Ruxsatov Sinov${n}`}, 'Ruxsatov', ${`Sinov${n}`}, 2005, 'Sinov OTT', '+998900000000', 'qabul', ${level}, ${levelAt}, ${id}, ${`SINOV-${id}`}, ${`sinov-${id}`}, ${berilgan}, ${kun(300)}, ${qayta}, ${qayta ? new Date().toISOString() : null})`)
  for (let i = 1; i <= tadbir; i++) await d.execute(sql`INSERT INTO "meet_people" ("meet_id", "chat_id", "key", "token", "came_at") VALUES (${BOSH + i}, ${id}, ${`${BOSH + i}:${id}`}, ${`t${i}-${id}`}, now())`)
  if (rahbar) await d.execute(sql`INSERT INTO "officers" ("id", "status", "post", "name", "last_name", "first_name", "place", "phone", "appointed_at", "tg_chat_id", "cert_no", "cert_valid_until") VALUES (${id}, 'qabul', 'yonalish', 'Ruxsatov Sinov', 'Ruxsatov', 'Sinov', 'Sinov OTT', '+998900000000', '2026-09-01', ${id}, ${`SINOV-K-${id}`}, ${kun(300)})`)
  return id
}
beforeAll(async () => {
  await tozala()
  const d = await dr()
  for (let i = 1; i <= 6; i++) await d.execute(sql`INSERT INTO "meets" ("id", "title", "start", "end", "place", "secret", "status") VALUES (${BOSH + i}, 'Sinov', now() - make_interval(days => ${i}::int), now() - make_interval(days => ${i}::int), 'Zal', 'sir', ${i === 6 ? 'bekor' : 'yakunlandi'})`)
})
afterAll(tozala)

const bor = async (d: 'faol' | 'tashabbuskor' | 'peshqadam') => (await (await R()).nomzodlar(d)).map((x) => x.id).filter((i) => i >= BOSH && i < BOSH + 100)

it('“Faol”: faqat a’zo bo‘lgandan keyingi 5 ta tadbir, bekor qilingan tadbir sanalmaydi', async () => {
  const mos = await odam(1, { tadbir: 5 })
  const kam = await odam(2, { tadbir: 4 })
  await odam(3, { tadbir: 5, berilgan: kun(-3) }) // ikkita tadbir a’zolikdan oldin bo‘lgan
  const koord = await odam(4, { tadbir: 5, rahbar: true })
  const bekorli = await odam(5, { tadbir: 6 })
  expect(await bor('faol')).toEqual([mos, bekorli])
  const { bosqichHolat } = await R()
  expect(await bosqichHolat(kam)).toMatchObject({ rahbar: false, tadbir: 4, ruxsat: null })
  expect((await bosqichHolat(BOSH + 3)).tadbir).toBe(3)
  expect((await bosqichHolat(bekorli)).tadbir).toBe(5)
  expect((await bosqichHolat(koord)).rahbar).toBe(true)
})

it('almashtirilgan guvohnomada a’zolik birinchisidan boshlanadi', async () => {
  const d = await dr()
  const id = await odam(6, { tadbir: 5, berilgan: kun(-60), qayta: true })
  await d.execute(sql`INSERT INTO "memberships" ("id", "name", "last_name", "first_name", "birth_year", "place", "phone", "status", "level", "tg_chat_id", "cert_no", "cert_token", "cert_issued_at", "cert_valid_until") VALUES (${BOSH + 7}, 'Ruxsatov Yangi', 'Ruxsatov', 'Yangi', 2005, 'Sinov OTT', '+998900000000', 'qabul', 'azo', ${id}, 'SINOV-Y', 'sinov-y', ${kun(0)}, ${kun(300)})`)
  expect((await (await R()).bosqichHolat(BOSH + 7)).tadbir).toBe(5)
})

it('“Tashabbuskor” loyihasi borga, “Peshqadam” bir yil to‘lganga chiqadi', async () => {
  const d = await dr()
  const loyihali = await odam(10, { level: 'faol' })
  await odam(11, { level: 'faol' })
  await d.execute(sql`INSERT INTO "achievements" ("name", "kind", "title", "year", "chat_id", "status") VALUES ('Sinov', 'loyiha', 'Sinov loyihasi', 2027, ${loyihali}, 'ozi')`)
  expect(await bor('tashabbuskor')).toEqual([loyihali])
  const eski = await odam(12, { level: 'tashabbuskor', levelAt: new Date(Date.now() - 400 * 86_400_000).toISOString() })
  await odam(13, { level: 'tashabbuskor', levelAt: new Date(Date.now() - 300 * 86_400_000).toISOString() })
  await odam(14, { level: 'tashabbuskor' })
  expect(await bor('peshqadam')).toEqual([eski])
})

it('ruxsat: navbatdagi bosqich, bir marta, koordinatorga yo‘q; muddati o‘tadi va tugatiladi', async () => {
  const { bosqichHolat, ruxsatTugat, ruxsatYoz, ruxsatOlganlar } = await R()
  const d = await dr()
  const r = await ruxsatYoz([BOSH + 1, BOSH + 2, BOSH + 4, BOSH + 10], 'Sinov')
  expect(r.map((x) => [x.id, x.daraja]).sort()).toEqual([[BOSH + 1, 'faol'], [BOSH + 10, 'tashabbuskor'], [BOSH + 2, 'faol']].sort())
  expect(r[0].gacha).toBe(kun(30))
  expect(await ruxsatYoz([BOSH + 1], 'Sinov')).toEqual([])
  expect((await bosqichHolat(BOSH + 1)).ruxsat).toBe('faol')
  expect(await bor('faol')).not.toContain(BOSH + 1)
  expect((await ruxsatOlganlar()).some((x) => x.id === BOSH + 1)).toBe(true)
  await d.execute(sql`UPDATE "memberships" SET "level_allow_at" = now() - interval '31 days' WHERE "id" = ${BOSH + 1}`)
  expect((await bosqichHolat(BOSH + 1)).ruxsat).toBeNull()
  expect(await bor('faol')).toContain(BOSH + 1)
  expect(await ruxsatTugat(BOSH + 2)).toBe(true)
  expect(await ruxsatTugat(BOSH + 2)).toBe(false)
  // arizasi ochiq a’zoga qayta ochilmaydi
  await d.execute(sql`INSERT INTO "level_requests" ("status", "member_id", "name", "place", "from", "level", "text") VALUES ('yangi', ${BOSH + 2}, 'Sinov', 'Sinov OTT', 'azo', 'faol', 'Sinov matni')`)
  expect(await ruxsatYoz([BOSH + 2], 'Sinov')).toEqual([])
})

it('a’zoni ismi bo‘yicha topish va bosqich berilganda ruxsat yopilishi', async () => {
  const { azoTop, bosqichHolat } = await R()
  expect((await azoTop('ruxsatov sinov10')).map((x) => x.id)).toEqual([BOSH + 10])
  expect(await azoTop('%%%')).toEqual([])
  const { bosqichQoy } = await import('@/lib/guvohnoma/bosqich-ber')
  await bosqichQoy(BOSH + 10, 'tashabbuskor')
  expect(await bosqichHolat(BOSH + 10)).toMatchObject({ ruxsat: null })
  expect((await (await dr()).execute(sql`SELECT "level_at" FROM "memberships" WHERE "id" = ${BOSH + 10}`)).rows[0].level_at).toBeTruthy()
})
