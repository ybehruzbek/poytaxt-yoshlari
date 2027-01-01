// @vitest-environment node
import { createServer, type Server } from 'node:http'

import { sql } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const BOSH = 970000
const yetdi: { chat: string; rasm: Buffer; izoh: string }[] = []
let uzilsin = true
let server: Server

/** Soxta Telegram: haqiqiy botga hech narsa bormaydi */
beforeAll(async () => {
  server = createServer((q, s) => {
    const b: Buffer[] = []
    q.on('data', (x) => b.push(x))
    q.on('end', async () => {
      const f = await new Response(Buffer.concat(b), { headers: { 'Content-Type': q.headers['content-type'] ?? '' } }).formData()
      const chat = String(f.get('chat_id'))
      const javob = (kod: number, j: object) => (s.writeHead(kod, { 'Content-Type': 'application/json' }), s.end(JSON.stringify(j)))
      if (chat === `${BOSH + 6}`) return javob(403, { ok: false, description: 'Forbidden: bot was blocked by the user' })
      if (chat === `${BOSH + 7}` && uzilsin) return javob(502, { ok: false, description: 'Bad Gateway' })
      yetdi.push({ chat, rasm: Buffer.from(await (f.get('photo') as File).arrayBuffer()), izoh: String(f.get('caption')) })
      javob(200, { ok: true, result: { message_id: yetdi.length, photo: [{ file_id: `sinov-rasm-${chat}`, width: 1080, height: 1920 }] } })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  process.env.TG_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  process.env.TG_CHAT_BOT_TOKEN = '123456:SINOV_sinov_SINOV_sinov_SINOV'
})

const tozala = async () => {
  const { drizzle } = await import('@/lib/tgchat/yozish')
  const d = await drizzle()
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'tabrik:%'`)
  for (const t of ['officers', 'memberships']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_messages" WHERE "chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
}
afterAll(async () => {
  await tozala()
  server.close()
})

it('har kimga o‘z guruhi bo‘yicha bir marta boradi, uzilsa davom etadi', async () => {
  const { db, drizzle } = await import('@/lib/tgchat/yozish')
  const y = await import('@/lib/tabrik/yubor')
  const { bayramTop } = await import('@/lib/tabrik/bayramlar')
  // muddati sinov kuniga bog‘liq bo‘lmasin
  const b = { ...bayramTop('yangi-yil-2027')!, dan: '2000-01-01', gacha: '2099-01-01' }
  type G = Parameters<typeof y.tabrikTarqat>[1]
  const [tabrikBoshla, tabrikTarqat, tabrikToxtat] = [y.tabrikBoshla, y.tabrikTarqat, y.tabrikToxtat].map((f) => (g: G) => f(b, g))
  const tabrikHolati = () => y.tabrikHolati(b)
  await db()
  await tozala()
  const d = await drizzle()
  // bazada boshqa yozuvlar bo‘lsa ham, faqat shu sinovdagilar sanaladi
  const oldin = Object.fromEntries((await tabrikHolati()).map((x) => [x.v, x.jami]))
  const biznikilar = () => yetdi.filter((x) => +x.chat >= BOSH && +x.chat < BOSH + 100)
  for (let i = 1; i <= 9; i++) await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blocked") VALUES (${BOSH + i}, ${`${BOSH + i}`}, ${i === 4})`)
  const azo = (i: number, o: { bekor?: boolean; muddat?: string } = {}) =>
    d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "patronymic", "birth_year", "phone", "place", "tg_chat_id", "cert_no", "cert_valid_until", "cert_revoked_at")
      VALUES ('Sinov', 'ODIL', 'SINOV', 'YUSUPOVICH', 2005, ${`+99890${BOSH + i}`}, 'Sinov OTT', ${BOSH + i}, ${`SINOV-A-${i}`}, ${o.muddat ?? '2099-01-01'}, ${o.bekor ? sql`now()` : sql`NULL`})`)
  const rahbar = (i: number, post: string) =>
    d.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "patronymic", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_valid_until")
      VALUES ('Sinov', 'Nilufar', 'Sinova', 'Anvar qizi', ${`+99891${BOSH + i}`}, 'Sinov OTT', '2026-01-01', ${sql.raw(`'${post}'`)}, 'qabul', ${BOSH + i}, ${`SINOV-R-${i}`}, '2099-01-01')`)
  await rahbar(1, 'yetakchi')
  await azo(1) // yetakchi ayni paytda a’zo ham: faqat yetakchi tabrigini oladi
  await rahbar(2, 'fakultet')
  await azo(2)
  await azo(3)
  await azo(4) // botni bloklagan
  await azo(5, { bekor: true })
  await azo(6) // yuborish paytida blok chiqadi
  await azo(7) // birinchi urinishda Telegram ishlamaydi
  await azo(8, { muddat: '2020-01-01' })
  const holat = async (v: string) => (await tabrikHolati()).find((x) => x.v === v)!
  expect((await holat('yetakchilar')).jami - oldin.yetakchilar).toBe(1)
  expect((await holat('koordinatorlar')).jami - oldin.koordinatorlar).toBe(1)
  expect((await holat('azolar')).jami - oldin.azolar).toBe(3)

  // faqat ayollar uchun bayram: jinsi mos kelmaganlar ro‘yxatga kirmaydi
  await d.execute(sql`UPDATE "memberships" SET "gender" = CASE WHEN "tg_chat_id" = ${BOSH + 3} THEN 'ayol' ELSE 'erkak' END::enum_memberships_gender WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  const ayol = (await y.tabrikRoyxati({ ...b, kimga: 'ayol' }, { q: 'SINOV-A' })).l.map((x) => x.chat)
  expect(ayol).toEqual([BOSH + 3])

  // tasdiqsiz hech kimga bormaydi
  await tabrikTarqat('azolar')
  expect(yetdi).toHaveLength(0)

  await tabrikBoshla('yetakchilar')
  await tabrikTarqat('yetakchilar')
  expect(biznikilar().map((x) => x.chat)).toEqual([`${BOSH + 1}`])
  const m = await sharp(biznikilar()[0].rasm).metadata()
  expect([m.width, m.height, m.format]).toEqual([1080, 1920, 'jpeg'])

  await tabrikBoshla('azolar')
  await tabrikTarqat('azolar')
  expect((await holat('azolar')).qoldi).toBeGreaterThan(0) // uzilgan odam navbatda qoladi
  uzilsin = false
  await tabrikTarqat('azolar')
  await Promise.all([tabrikTarqat('azolar'), tabrikTarqat('azolar')])
  const kimga = biznikilar().map((x) => x.chat).sort()
  expect(kimga).toEqual([1, 3, 7].map((i) => `${BOSH + i}`))
  expect((await holat('azolar')).qoldi).toBe(0)

  // har biriga bitta yozuv, rasmi bilan; suhbat ro‘yxatda yuqoriga ko‘tarilmaydi
  const yozuv = (await d.execute(sql`SELECT m."chat_id", m."dir"::text AS dir, m."file_id", m."file_kind"::text AS tur, c."last_at" FROM "tg_messages" m JOIN "tg_chats" c ON c."id" = m."chat_id" WHERE m."chat_id" BETWEEN ${BOSH} AND ${BOSH + 99} ORDER BY 1`)).rows
  expect(yozuv).toEqual([1, 3, 7].map((i) => ({ chat_id: BOSH + i, dir: 'out', file_id: `sinov-rasm-${BOSH + i}`, tur: 'rasm', last_at: null })))

  // tabrik sababli hech kimning guvohnomasi bekor bo‘lmaydi
  expect((await d.execute(sql`SELECT "cert_revoked_at" FROM "memberships" WHERE "tg_chat_id" = ${BOSH + 6}`)).rows[0].cert_revoked_at).toBeNull()

  // muddati o‘tgan bayram tasdiqlangan bo‘lsa ham bormaydi; har bir bayramning hisobi alohida
  const eski = { ...b, v: 'sinov-bayrami', gacha: '2000-01-02' }
  await y.tabrikBoshla(eski, 'yetakchilar')
  await y.tabrikTarqat(eski, 'yetakchilar')
  expect(biznikilar()).toHaveLength(3)
  expect((await y.tabrikHolati(eski)).find((x) => x.v === 'yetakchilar')!.yetdi).toBe(0)

  // belgilangan vaqtgacha bormaydi, holatda reja ko‘rinadi; vaqti kelgach boradi
  await y.tabrikBoshla(b, 'koordinatorlar', { kim: 'Sinov', vaqt: new Date(Date.now() + 3600_000) })
  await tabrikTarqat('koordinatorlar')
  expect(biznikilar()).toHaveLength(3)
  const reja = await holat('koordinatorlar')
  expect([!!reja.reja, reja.ketmoqda, reja.kim]).toEqual([true, false, 'Sinov'])

  // uzilganlar “yetmadi” bo‘lib turadi va qayta yuboriladi; yetganlarga ikkinchi marta bormaydi
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${`tabrik:yangi-yil-2027:yetdi:${BOSH + 3}`}`)
  await d.execute(sql`UPDATE "tg_notices" SET "created_at" = now() - interval '10 minutes' WHERE "key" = ${`tabrik:yangi-yil-2027:olgan:${BOSH + 3}`}`)
  expect((await holat('azolar')).xato).toBe(1)
  expect(await y.tabrikQayta(b, 'azolar')).toBe(1)
  await tabrikTarqat('azolar')
  expect(biznikilar().map((x) => x.chat).sort()).toEqual([1, 3, 3, 7].map((i) => `${BOSH + i}`))

  // keyin guvohnoma olgan odam o‘zi oladi, ro‘yxatda ismi bilan topiladi
  await azo(9)
  await tabrikTarqat('azolar')
  expect(biznikilar().at(-1)!.chat).toBe(`${BOSH + 9}`)
  const r = await y.tabrikRoyxati(b, { holat: 'yetdi', q: 'SINOV-A-9' })
  expect(r.l.map((x) => [x.chat, x.guruh, x.holat])).toEqual([[BOSH + 9, 'azolar', 'yetdi']])

  // panelda qo‘shilgan bayram: tasdiqdan keyin matni yoki ism joyi o‘zgarsa, tasdiq kuchini yo‘qotadi
  const p = { ...b, v: 'b999999', id: 999999, fon: { yetakchilar: 'yoq.webp' } }
  await y.tabrikBoshla(p, 'yetakchilar', { vaqt: new Date(Date.now() - 1000) })
  const ketadi = async (x: typeof p) => (await y.tabrikHolati(x)).find((h) => h.v === 'yetakchilar')!.ketmoqda
  expect(await ketadi(p)).toBe(true)
  for (const x of [{ ...p, izoh: 'Boshqa matn' }, { ...p, fon: { yetakchilar: 'boshqa.webp' } }, { ...p, joy: { ...p.joy, yetakchilar: [{ ...p.joy.yetakchilar[0], y: 100 }] } }]) {
    expect(await ketadi(x)).toBe(false)
    await y.tabrikTarqat(x, 'yetakchilar')
    expect(biznikilar()).toHaveLength(5)
    expect(await y.boshlangan(x)).toBe(false) // hech kimga urinilmagan ham
  }

  // to‘xtatilgan guruhga bormaydi
  await tabrikBoshla('koordinatorlar')
  await tabrikToxtat('koordinatorlar')
  await tabrikTarqat('koordinatorlar')
  expect(biznikilar()).toHaveLength(5)
}, 60_000)

it('yozuv: noma’lum maydon, chegaradan chiqqan yoki begona qiymat olinmaydi', async () => {
  const { YOZUV, yozuvOl, yozuvlarOl } = await import('@/lib/tabrik/bayramlar')
  expect(yozuvOl(YOZUV)).toEqual(YOZUV)
  for (const x of [{ y: 5000 }, { fs: 500 }, { rang: 'red;}' }, { ortada: 'ha' }, { x: Number.NaN }, { matn: '{telefon}' }, { matn: ' ' }, { shrift: 'yoq' }]) expect(yozuvOl({ ...YOZUV, ...x })).toBeNull()
  expect([yozuvlarOl(null), yozuvlarOl([]), yozuvlarOl(Array(5).fill(YOZUV))]).toEqual([null, null, null])
})

it('matnga har bir odamning ma’lumoti qo‘yiladi', async () => {
  const { MUROJAAT, NAMUNALAR, toldir } = await import('@/lib/tabrik/bayramlar')
  const t = (m: string, o = NAMUNALAR[0]) => toldir(m, o, 'a’zolarimiz').map((x) => x.t).join('')
  expect(t(MUROJAAT)).toBe('Hurmatli Odil Yusupovich!')
  expect(t('{familiya} {ism} {ota}')).toBe('Karimov Odil Yusupovich')
  expect(t('{tashkilot}, № {raqam}')).toBe('Toshkent davlat iqtisodiyot universiteti, № 2026-00001')
  expect(t(MUROJAAT, { ...NAMUNALAR[0], ota: '' })).toBe('Hurmatli Odil!')
  expect(t(MUROJAAT, { ...NAMUNALAR[0], ism: '' })).toBe('Hurmatli a’zolarimiz!')
  expect(t('{tashkilot}', { ...NAMUNALAR[0], tashkilot: '' })).toBe('')
})

it('tayyor bayramlar: eng yaqin sana, yil va kimga', async () => {
  const { TAYYOR, tayyorTol, yaqinlari } = await import('@/lib/tabrik/tayyor')
  const t = (k: string, bugun: string) => tayyorTol(TAYYOR.find((x) => x.k === k)!, bugun)
  expect(t('navroz', '2026-12-31')).toMatchObject({ t: 'Navro‘z, 2027', dan: '2027-03-21', gacha: '2027-03-24', kimga: 'hamma' })
  expect(t('navroz', '2027-03-22')).toMatchObject({ dan: '2027-03-22', gacha: '2027-03-24' }) // bayram ketayotgan bo‘lsa, bugundan
  expect(t('navroz', '2027-03-25').dan).toBe('2028-03-21')
  expect(t('yangiyil', '2027-11-01')).toMatchObject({ t: 'Yangi yil, 2028', dan: '2027-12-31', gacha: '2028-01-05' })
  expect(t('yangiyil', '2027-01-02')).toMatchObject({ t: 'Yangi yil, 2027', dan: '2027-01-02', gacha: '2027-01-05' }) // yil almashganda ham o‘sha bayram ochiq
  expect(t('yangiyil', '2027-01-06')).toMatchObject({ t: 'Yangi yil, 2028', dan: '2027-12-31' })
  expect(t('mart8', '2027-01-01').kimga).toBe('ayol')
  expect(t('ramazon', '2027-01-01').dan).toBe('')
  expect(yaqinlari('2027-02-01')[0].k).toBe('mart8')
})
