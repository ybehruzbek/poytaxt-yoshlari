// @vitest-environment node
import { createServer, type Server } from 'node:http'

import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { TUG_HUDUDLAR } from '@/lib/tug-joy'

vi.mock('server-only', () => ({}))

const BOSH = 971000
type Xat = { chat: string; text: string; tugma: string[] }
const xatlar: Xat[] = []
let server: Server
beforeAll(async () => {
  server = createServer((q, s) => {
    const b: Buffer[] = []
    q.on('data', (x) => b.push(x))
    q.on('end', () => {
      const f = JSON.parse(Buffer.concat(b).toString() || '{}')
      const javob = (kod: number, j: object) => (s.writeHead(kod, { 'Content-Type': 'application/json' }), s.end(JSON.stringify(j)))
      if (f.chat_id === `${BOSH + 5}`) return javob(403, { ok: false, description: 'Forbidden: bot was blocked by the user' })
      if (f.text && f.chat_id) xatlar.push({ chat: f.chat_id, text: toJoriyAlifbo(f.text), tugma: (f.reply_markup?.inline_keyboard ?? []).flat().map((t: { callback_data: string }) => t.callback_data) })
      javob(200, { ok: true, result: { message_id: xatlar.length + 9000 } })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  process.env.TG_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  process.env.TG_CHAT_BOT_TOKEN = '123456:SINOV_sinov_SINOV_sinov_SINOV'
})
const tozala = async () => {
  const d = await (await import('@/lib/tgchat/yozish')).drizzle()
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'tug-joy:%'`)
  for (const t of ['officers', 'memberships', 'volunteers']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_messages" WHERE "chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
}
afterAll(async () => {
  await tozala()
  server.close()
})

it('tugma o‘rniga yozilgan manzil tushuniladi, oddiy gap esa xodimga boradi', async () => {
  const { manzilOqi } = await import('@/lib/tgchat/hamma-joy')
  expect(manzilOqi('Samarqand viloyati, Jomboy tumani')).toEqual({ hudud: 'Samarqand viloyati', tuman: 'Jomboy tumani' })
  expect(manzilOqi('Farg‘ona viloyati')).toEqual({ hudud: 'Farg‘ona viloyati' })
  expect(manzilOqi('Toshkent shahri')).toEqual({ hudud: 'Toshkent shahri' })
  expect(manzilOqi('toshkent viloyati')).toEqual({ hudud: 'Toshkent viloyati' })
  for (const s of ['Samarqand viloyatida tadbir bormi?', 'Navoiy viloyati uchun qayerga murojaat qilaman', 'Ha', 'Joziba mfy, Sebzor ko‘chasi 13-uy', 'Rahmat']) expect(manzilOqi(s), s).toBeNull()
})

it('a’zo va volontyordan joyi so‘raladi, rahbardan emas; javob hamma yozuviga tushadi', async () => {
  const { db, drizzle } = await import('@/lib/tgchat/yozish')
  const s = await import('@/lib/tgchat/hamma-joy')
  const { kelgan } = await import('@/lib/tgchat/kelgan')
  await db()
  await tozala()
  const d = await drizzle()
  for (let i = 1; i <= 8; i++) await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id") VALUES (${BOSH + i}, ${`${BOSH + i}`})`)
  const azo = (i: number, ism: string, o: { joy?: string; sana?: string } = {}) =>
    d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "patronymic", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "status", "cert_no", "cert_valid_until", "birth_region")
      VALUES (${`Joyov ${ism}`}, ${ism}, 'Joyov', 'Aliyevich', 2004, ${o.sana ?? '2004-03-15'}, 'erkak', ${`+99893${BOSH + i}`}, 'Sinov', ${BOSH + i}, 'qabul', ${`J-${i}-${ism}`}, '2099-01-01', ${o.joy ?? null})`)
  const vol = (i: number, ism: string, sana: string | null) =>
    d.execute(sql`INSERT INTO "volunteers" ("name", "first_name", "last_name", "patronymic", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "status", "cert_no", "cert_valid_until", "dirs")
      VALUES (${`Joyov ${ism}`}, ${ism}, 'Joyov', 'Aliyevich', 2004, ${sana}, 'erkak', ${`+99893${BOSH + i}`}, 'Sinov', ${BOSH + i}, 'qabul', ${`VJ-${i}`}, '2099-01-01', 'Ekologiya')`)
  await azo(1, 'Odil')
  await vol(1, 'Odil', '2004-03-15')
  await vol(2, 'Vali', null) // sanasi ham yo‘q
  await azo(3, 'Toliq', { joy: 'Buxoro viloyati' })
  await azo(4, 'Rahbar')
  await d.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "phone", "place", "unit", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_valid_until") VALUES ('Joyov Rahbar', 'Rahbar', 'Joyov', '+998931112233', 'Sinov OTT', '', '2026-06-01', 'yetakchi', 'qabul', ${BOSH + 4}, 'YJ-4', '2099-01-01')`)
  await azo(5, 'Blok')
  await azo(6, 'Aka')
  await azo(6, 'Jamshid', { sana: '2006-08-01' }) // bitta hisobda ikki kishi
  await azo(7, 'Chet')
  const biz = (i: number) => xatlar.filter((x) => x.chat === `${BOSH + i}`)
  const oxirgi = (i: number) => biz(i).at(-1)!
  let m = 100
  const yozdi = (i: number, text: string) => kelgan({ update_id: ++m, message: { message_id: m, date: 0, chat: { id: BOSH + i, type: 'private' }, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, text } } as never)
  const bosdi = (i: number, data: string) => kelgan({ update_id: ++m, callback_query: { id: `${m}`, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, data, message: { message_id: 7, date: 0, chat: { id: BOSH + i, type: 'private' } } } } as never)
  const joyi = async (t: string, i: number) => (await d.execute(sql`SELECT "first_name" ism, "birth_date" sana, "birth_region" h, "birth_district" t FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" = ${BOSH + i} ORDER BY "id"`)).rows
  const H = (t: string) => TUG_HUDUDLAR.indexOf(t)

  expect(await s.joySora(12)).toBe(0) // yoqilmagan
  await s.joyYoqish('Sinov')
  expect(await s.joySora(22)).toBe(0) // kechasi yozilmaydi
  for (let n = 0; n < 60 && (await s.joyHolati()).soralmagan; n++) await s.joySora(12)
  expect([1, 2, 3, 4, 5, 6, 7].map((i) => biz(i).length)).toEqual([1, 1, 0, 0, 0, 1, 1]) // hammaga bir martadan
  expect(oxirgi(1).text).toMatch(/^Hurmatli Odil Aliyevich![\s\S]*2004-yil 15-mart[\s\S]*hududingizni tanlang/)
  expect(oxirgi(1).tugma.every((x) => x.startsWith('j:'))).toBe(true)

  // tugma bilan: javob a’zolik va volontyorlik yozuviga birga tushadi
  await bosdi(1, `j:v:${H('Farg‘ona viloyati')}`)
  expect(oxirgi(1).text).toContain('tuman yoki shahringizni')
  await bosdi(1, oxirgi(1).tugma[0])
  for (const t of ['memberships', 'volunteers']) expect((await joyi(t, 1))[0].h).toBe('Farg‘ona viloyati')
  expect(oxirgi(1).text).toContain('to‘liq saqlandi')

  // sanasi yo‘q volontyor: avval sana, keyin yozib yuborilgan manzil
  expect(oxirgi(2).tugma).toEqual(['j:y'])
  await bosdi(2, 'j:h:20050907')
  expect((await joyi('volunteers', 2))[0].sana).toBe('2005-09-07')
  await yozdi(2, 'Samarqand viloyati, Jomboy tumani')
  expect((await joyi('volunteers', 2))[0]).toMatchObject({ h: 'Samarqand viloyati', t: 'Jomboy tumani' })

  // bitta hisobdagi ikki kishidan alohida so‘raladi, biriniki ikkinchisiga yozilmaydi
  await bosdi(6, `j:v:${H('Toshkent shahri')}`)
  expect(oxirgi(6).text).toContain('Jamshid')
  expect((await joyi('memberships', 6)).map((x) => x.h)).toEqual(['Toshkent shahri', null])
  await yozdi(6, 'Xorazm viloyati') // faqat viloyat: tumani so‘raladi
  expect(oxirgi(6).text).toContain('Xorazm viloyati. Tug‘ilgan tuman')

  await bosdi(7, `j:v:${H('Xorijiy davlat')}`)
  await yozdi(7, 'Qozog‘iston')
  expect((await joyi('memberships', 7))[0]).toMatchObject({ h: 'Xorijiy davlat', t: 'Qozog‘iston' })

  // tugatgan odamning keyingi gapi ushlab qolinmaydi
  expect(await s.joyMatni({ id: BOSH + 7 } as never, 'Samarqand viloyati', 'x:1')).toBe(false)
}, 60_000)
