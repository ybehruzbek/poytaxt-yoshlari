// @vitest-environment node
import { createServer, type Server } from 'node:http'

import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { sanaOqi } from '@/lib/tabrik/tugilgan/sana-oqi'
import { TUG_HUDUDLAR, tugJoyMatni, tugJoyOqi } from '@/lib/tug-joy'

vi.mock('server-only', () => ({}))

describe('Botda yozilgan sana', () => {
  const o = (s: string) => sanaOqi(s, '2027-01-02')
  it('odatdagi yozilishlar tushuniladi', () => {
    for (const s of ['15.03.2004', '15/3/2004', '15-03-2004', '15 03 2004', '2004-03-15', '15032004', '15-mart 2004-yil', '15 mart 2004', '2004-yil 15-mart', '15.03.2004.', '15.03.2004-yil', '15 март 2004', '15 марта 2004 г.']) expect(o(s), s).toEqual({ sana: '2004-03-15' })
    expect(o('7-Sentabr 2005')).toEqual({ sana: '2005-09-07' })
    expect(o('29.02.2004')).toEqual({ sana: '2004-02-29' })
  })
  it('xato sana sababi bilan qaytadi, oddiy gap esa savol bo‘lib qoladi', () => {
    for (const s of ['15.03', '15-mart', '15.03.04']) expect(o(s), s).toEqual({ xato: 'yil' })
    for (const s of ['31.02.2004', '15.13.2004', '29.02.2005']) expect(o(s), s).toEqual({ xato: 'notogri' })
    for (const s of ['15.03.2026', '15.03.1904']) expect(o(s), s).toEqual({ xato: 'yosh' })
    for (const s of ['Salom', '', '998901234567', '12 ta guvohnoma 2004', 'Tadbir 15.03.2027 kuni bo‘ladimi?', '2004', '5 kishi']) expect(o(s), s).toBeNull()
  })
})

it('tug‘ilgan joy: Toshkent shahrida tuman so‘ralmaydi, viloyatda so‘raladi', () => {
  expect(tugJoyOqi('Toshkent shahri', 'Chilonzor tumani')).toEqual({ birthRegion: 'Toshkent shahri', birthDistrict: '' })
  expect(tugJoyOqi('Qashqadaryo viloyati', '')).toHaveProperty('xato')
  expect(tugJoyOqi('Qashqadaryo viloyati', 'Quva tumani')).toHaveProperty('xato')
  const j = tugJoyOqi('Qashqadaryo viloyati', 'Koson tumani')
  expect('xato' in j ? '' : tugJoyMatni(j)).toBe('Qashqadaryo viloyati, Koson tumani')
  expect(tugJoyOqi('Xorijiy davlat', 'Qozog‘iston')).not.toHaveProperty('xato')
  expect(tugJoyOqi('', '')).toHaveProperty('xato')
})

const BOSH = 970000
type Xat = { amal: string; chat: string; text: string; tugma: string[] }
const xatlar: Xat[] = []
let uzilsin = true
let raqam = 5000
let server: Server
beforeAll(async () => {
  server = createServer((q, s) => {
    const b: Buffer[] = []
    q.on('data', (x) => b.push(x))
    q.on('end', () => {
      const json = (q.headers['content-type'] ?? '').includes('json')
      const f = json ? JSON.parse(Buffer.concat(b).toString() || '{}') : {}
      const javob = (kod: number, j: object) => (s.writeHead(kod, { 'Content-Type': 'application/json' }), s.end(JSON.stringify(j)))
      const amal = q.url!.split('/').pop()!
      if (amal === 'sendMessage' && f.chat_id === `${BOSH + 5}`) return javob(403, { ok: false, description: 'Forbidden: bot was blocked by the user' })
      if (amal === 'sendMessage' && f.chat_id === `${BOSH + 6}` && uzilsin) return javob(502, { ok: false, description: 'Bad Gateway' })
      if (f.text && f.chat_id) xatlar.push({ amal, chat: f.chat_id, text: toJoriyAlifbo(f.text), tugma: (f.reply_markup?.inline_keyboard ?? []).flat().map((t: { callback_data: string }) => t.callback_data) })
      javob(200, { ok: true, result: { message_id: ++raqam, photo: [{ file_id: 'r' }], document: { file_id: 'd' } } })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  process.env.TG_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  process.env.TG_CHAT_BOT_TOKEN = '123456:SINOV_sinov_SINOV_sinov_SINOV'
})
const tozala = async () => {
  const d = await (await import('@/lib/tgchat/yozish')).drizzle()
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'tugilgan-sana:%'`)
  await d.execute(sql`DELETE FROM "membership_photos" WHERE "filename" = ${`sinov-${BOSH}.jpg`}`)
  for (const t of ['officers', 'memberships', 'volunteers']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_messages" WHERE "chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
}
afterAll(async () => {
  await tozala()
  server.close()
})

it('bot sana, joy va a’zolikka rozilikni so‘raydi, a’zolik guvohnomasi o‘zi chiqadi', async () => {
  const { db, drizzle } = await import('@/lib/tgchat/yozish')
  const s = await import('@/lib/tgchat/tugilgan-sana')
  const { kelgan } = await import('@/lib/tgchat/kelgan')
  const { kunRoyxati } = await import('@/lib/tabrik/tugilgan/yubor')
  const { tasdiqlaYadro } = await import('@/lib/guvohnoma/rahbar-qaror')
  await db()
  await tozala()
  const d = await drizzle()
  for (let i = 1; i <= 9; i++) await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id") VALUES (${BOSH + i}, ${`${BOSH + i}`})`)
  const surat = Number((await d.execute(sql`INSERT INTO "membership_photos" ("filename") VALUES (${`sinov-${BOSH}.jpg`}) RETURNING "id"`)).rows[0].id)
  let n = 0
  const rahbar = (i: number, post: string, o: { ism?: string; fam?: string; cert?: boolean; suratsiz?: boolean } = {}) =>
    d.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "patronymic", "phone", "place", "unit", "appointed_at", "post", "status", "leader_review", "tg_chat_id", "photo_id", "cert_no", "cert_valid_until", "created_at")
      VALUES (${`${o.fam ?? `Sinov${'abcdefghij'[i]}ov`} ${o.ism ?? 'Odil'}`}, ${o.ism ?? 'Odil'}, ${o.fam ?? `Sinov${'abcdefghij'[i]}ov`}, 'Yusupovich', ${`+99894${BOSH + ++n}`}, 'Sinov OTT', '', '2026-06-01', ${sql.raw(`'${post}'`)}, ${sql.raw(o.cert === false ? `'yangi'` : `'qabul'`)}, 'ha', ${BOSH + i}, ${o.suratsiz ? null : surat}, ${o.cert === false ? null : `TS-R-${n}`}, '2028-11-30', '2026-12-25T10:00:00Z')`)
  await rahbar(1, 'yetakchi')
  await rahbar(1, 'yonalish') // bitta odam, ikki lavozim: bir marta so‘raladi
  await rahbar(2, 'fakultet') // a’zo, sanasi bor: faqat joyi so‘raladi
  await d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "status", "cert_no", "cert_valid_until") VALUES ('Sinovcov Odil', 'Odil', 'Sinovcov', 2005, '2005-05-05', 'erkak', '+998930000000', 'Sinov OTT', ${BOSH + 2}, 'qabul', 'TS-A-1', '2099-01-01')`)
  await rahbar(3, 'yonalish', { cert: false }) // arizasi ko‘rib chiqilayotgan koordinator
  await rahbar(5, 'yonalish') // botni bloklagan
  await rahbar(6, 'fakyonalish') // Telegram vaqtincha javob bermaydi
  await rahbar(7, 'yonalish', { suratsiz: true }) // chet elda, 1990-yilda tug‘ilgan
  const biz = () => xatlar.filter((x) => +x.chat > BOSH && +x.chat < BOSH + 100)
  const kimlar = (l: Xat[]) => l.map((x) => +x.chat - BOSH).sort()
  const oxirgi = (i: number) => biz().filter((x) => x.chat === `${BOSH + i}`).at(-1)!
  let m = 100
  const yozdi = (i: number, text: string) => kelgan({ update_id: ++m, message: { message_id: m, date: 0, chat: { id: BOSH + i, type: 'private' }, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, text } } as never)
  const bosdi = (i: number, data: string) => kelgan({ update_id: ++m, callback_query: { id: `${m}`, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, data, message: { message_id: 7, date: 0, chat: { id: BOSH + i, type: 'private' } } } } as never)
  const azolar = async (i: number) => (await d.execute(sql`SELECT "birth_date" sana, "birth_region" hudud, "birth_district" tuman, "cert_no" raqam, "status" FROM "memberships" WHERE "tg_chat_id" = ${BOSH + i} ORDER BY "id"`)).rows
  const hudud = (t: string) => TUG_HUDUDLAR.indexOf(t)

  expect(await s.sanaSora(12)).toBe(0) // yoqilmagan
  await s.sorovYoqish('Sinov')
  expect(await s.sanaSora(22)).toBe(0) // kechasi yozilmaydi
  await s.sanaSora(12)
  uzilsin = false
  await s.sanaSora(12)
  await s.sanaSora(12)
  expect(kimlar(biz())).toEqual([1, 2, 3, 6, 7]) // hech kimga takror emas, uzilgani keyin yetdi
  expect(oxirgi(1).text).toMatch(/^Hurmatli Odil Yusupovich!/)
  expect(oxirgi(1).tugma[0]).toBe('b:y')
  expect(oxirgi(2).text).toContain('Tug‘ilgan hududingizni tanlang')

  // sana tugmalardan tanlanadi: yil, oy, kun
  await bosdi(1, 'b:y')
  expect(oxirgi(1).tugma).toContain('b:m:2004')
  await bosdi(1, 'b:m:2004')
  await bosdi(1, 'b:k:2004:2')
  expect(oxirgi(1).tugma.filter((x) => x.startsWith('b:d:'))).toHaveLength(29)
  await bosdi(1, 'b:k:2004:1')
  await bosdi(1, 'b:d:20040102')
  expect(oxirgi(1)).toMatchObject({ text: 'Tug‘ilgan sanangiz: 2004-yil 2-yanvar. To‘g‘rimi?', tugma: ['b:h:20040102', 'b:y'] })
  await bosdi(1, 'b:h:20040102')
  expect((await d.execute(sql`SELECT "birth_date" b FROM "officers" WHERE "tg_chat_id" = ${BOSH + 1}`)).rows.map((x) => x.b)).toEqual(['2004-01-02', '2004-01-02'])
  // viloyat, keyin tuman
  await bosdi(1, `b:v:${hudud('Qashqadaryo viloyati')}`)
  expect(oxirgi(1).tugma).toHaveLength(17)
  await bosdi(1, oxirgi(1).tugma[5])
  expect(oxirgi(1).text).toContain('Tug‘ilgan joyingiz saqlandi: Qashqadaryo viloyati, Koson tumani. A’zolik guvohnomangiz tayyorlanmoqda') // rozilik alohida so‘ralmaydi
  await bosdi(1, 'b:a') // eski xabardagi tugma bosilsa ham bitta guvohnoma
  expect(await azolar(1)).toMatchObject([{ sana: '2004-01-02', hudud: 'Qashqadaryo viloyati', tuman: 'Koson tumani', status: 'qabul', raqam: expect.stringMatching(/\d/) }])
  expect((await kunRoyxati('2027-01-02')).filter((x) => x.chat === BOSH + 1)).toMatchObject([{ toifa: 'yetakchi' }]) // tabrik bitta

  // a’zodan faqat joyi; Toshkent shahrida tuman so‘ralmaydi, yangi guvohnoma chiqmaydi
  await bosdi(2, `b:v:${hudud('Toshkent shahri')}`)
  expect(oxirgi(2).text).toBe('Tug‘ilgan joyingiz saqlandi: Toshkent shahri.')
  expect(await azolar(2)).toMatchObject([{ raqam: 'TS-A-1', hudud: 'Toshkent shahri', tuman: '' }])

  // ma’lumotsiz koordinatorga guvohnoma berilmaydi; to‘ldirgach, avval a’zolik, keyin koordinatorlik
  const id3 = Number((await d.execute(sql`SELECT "id" FROM "officers" WHERE "tg_chat_id" = ${BOSH + 3}`)).rows[0].id)
  const ber = () => tasdiqlaYadro({ id: 1, name: 'Sinov' }, () => undefined, id3, '2026-06-01', '2028-11-30', '')
  expect(await ber()).toMatchObject({ ok: false, message: expect.stringMatching(/tug‘ilgan sanasi va joyini hali kiritmagan/) })
  await yozdi(3, '15-mart 2005') // yozib yuborsa ham tushunadi
  await bosdi(3, 'b:h:20050315')
  await bosdi(3, `b:v:${hudud('Toshkent shahri')}`)
  expect(await azolar(3)).toMatchObject([{ sana: '2005-03-15', status: 'qabul' }])
  await d.execute(sql`UPDATE "officers" SET "photo_id" = NULL WHERE "id" = ${id3}`)
  expect(await ber()).toMatchObject({ ok: false, message: expect.stringMatching(/^Arizada surat yo‘q/) })
  await d.execute(sql`UPDATE "officers" SET "photo_id" = ${surat} WHERE "id" = ${id3}`)
  expect(await ber()).toMatchObject({ ok: true })

  // 30 yoshdan oshgan, chet elda tug‘ilgan amaldagi koordinator: davlat nomini yozadi
  await yozdi(7, '01.05.1990')
  await bosdi(7, 'b:h:19900501')
  await bosdi(7, `b:v:${hudud('Xorijiy davlat')}`)
  await yozdi(7, 'Qozog‘iston')
  expect(oxirgi(7).text).toContain('Guvohnomangizda suratingiz yo‘q') // surati yo‘qdan oxirida surat so‘raladi
  await d.execute(sql`UPDATE "officers" SET "photo_id" = ${surat} WHERE "tg_chat_id" = ${BOSH + 7}`)
  expect(await azolar(7)).toMatchObject([{ hudud: 'Xorijiy davlat', tuman: 'Qozog‘iston', status: 'qabul' }])

  // bitta hisobdagi boshqa familiyali a’zo rahbarning o‘zi hisoblanmaydi; tasdiqlangan raqam arizadagidan ustun; blok cheklovi shu yo‘lda ham amal qiladi
  const { azolikBer } = await import('@/lib/guvohnoma/rahbar-azolik')
  const yangi = async (i: number) => Number((await d.execute(sql`UPDATE "officers" SET "birth_date" = '2004-06-07', "birth_region" = 'Toshkent shahri' WHERE "tg_chat_id" = ${BOSH + i} RETURNING "id"`)).rows[0].id)
  await rahbar(8, 'yonalish', { fam: 'Karimjonov' })
  await rahbar(4, 'yonalish')
  await d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "status", "cert_no", "cert_valid_until") VALUES ('Boshqayev Odil', 'Odil', 'Boshqayev', 2001, '2001-01-01', 'erkak', '+998930000009', 'Sinov OTT', ${BOSH + 8}, 'qabul', 'TS-A-8', '2099-01-01')`)
  expect(await azolikBer(await yangi(8))).toBe('tekshir')
  expect((await azolar(8)).map((x) => x.status)).toEqual(['qabul', 'tekshir'])
  const id4 = await yangi(4)
  await d.execute(sql`UPDATE "tg_chats" SET "blok_soni" = 2, "phone" = '+998970000044' WHERE "id" = ${BOSH + 4}`)
  expect(await azolikBer(id4, true)).toBe('blok')
  await d.execute(sql`UPDATE "tg_chats" SET "blok_soni" = 1 WHERE "id" = ${BOSH + 4}`)
  expect(await azolikBer(id4)).toBe('ogohlantirish')
  expect(await azolar(4)).toEqual([])
  expect(await azolikBer(id4, true)).toBe('berildi')
  expect((await d.execute(sql`SELECT "phone" p FROM "memberships" WHERE "tg_chat_id" = ${BOSH + 4}`)).rows).toEqual([{ p: '+998970000044' }])
  await d.execute(sql`UPDATE "officers" SET "status" = 'rad' WHERE "tg_chat_id" = ${BOSH + 8}`)

  // ma’lumoti to‘liq, a’zoligi yo‘q amaldagi koordinatorga so‘ramasdan beriladi; botni bloklagan esa avval qoidaga rozilik beradi
  for (const i of [10, 11]) {
    await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blok_soni") VALUES (${BOSH + i}, ${`${BOSH + i}`}, ${i === 11 ? 1 : 0})`)
    await rahbar(i, 'yonalish', { fam: i === 10 ? 'Ozidanov' : 'Blokov' })
    await yangi(i)
  }
  await s.azolikTarqat()
  await s.azolikTarqat()
  expect((await azolar(10)).map((x) => x.status)).toEqual(['qabul'])
  expect(await azolar(11)).toEqual([])
  await s.sanaSora(12)
  expect(oxirgi(11)).toMatchObject({ tugma: ['b:a', 'b:v'], text: expect.stringContaining('bloklaganingiz') })
  await bosdi(11, 'b:a')
  expect((await azolar(11)).map((x) => x.status)).toEqual(['qabul'])

  // so‘ralmagan odamning gapi Kengashga boradi
  await yozdi(9, '15.03.2004')
  expect((await d.execute(sql`SELECT "kut_at" IS NOT NULL k FROM "tg_chats" WHERE "id" = ${BOSH + 9}`)).rows[0].k).toBe(true)

  // to‘ldirmaganga har 3 kunda, 3 martagacha eslatiladi; to‘ldirganlarga yozilmaydi
  const oldin = biz().length
  for (let k = 0; k < 5; k++) {
    await d.execute(sql`UPDATE "tg_notices" SET "updated_at" = now() - interval '4 days' WHERE "key" LIKE 'tugilgan-sana:%'`)
    await s.sanaSora(12)
  }
  const eslatma = biz().slice(oldin).filter((x) => /hali to‘liq emas/.test(x.text))
  expect(kimlar(eslatma)).toEqual([6, 6, 6])
  expect(await s.sorovHolati()).toMatchObject({ yoqilgan: true, kerak: 1, soralmagan: 0, kutilmoqda: 1, toldirgan: 5 })
}, 120_000)
