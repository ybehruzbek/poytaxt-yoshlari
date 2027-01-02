// @vitest-environment node
import { createServer, type Server } from 'node:http'

import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { sanaOqi } from '@/lib/tabrik/tugilgan/sana-oqi'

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

const BOSH = 970000
type Xat = { amal: string; chat: string; text: string; tugma: string[] }
const xatlar: Xat[] = []
let uzilsin = true
let server: Server
beforeAll(async () => {
  server = createServer((q, s) => {
    const b: Buffer[] = []
    q.on('data', (x) => b.push(x))
    q.on('end', () => {
      const f = JSON.parse(Buffer.concat(b).toString() || '{}')
      const javob = (kod: number, j: object) => (s.writeHead(kod, { 'Content-Type': 'application/json' }), s.end(JSON.stringify(j)))
      const amal = q.url!.split('/').pop()!
      if (amal === 'sendMessage' && f.chat_id === `${BOSH + 5}`) return javob(403, { ok: false, description: 'Forbidden: bot was blocked by the user' })
      if (amal === 'sendMessage' && f.chat_id === `${BOSH + 6}` && uzilsin) return javob(502, { ok: false, description: 'Bad Gateway' })
      if (f.text && f.chat_id) xatlar.push({ amal, chat: f.chat_id, text: toJoriyAlifbo(f.text), tugma: (f.reply_markup?.inline_keyboard ?? []).flat().map((t: { callback_data: string }) => t.callback_data) })
      javob(200, { ok: true, result: { message_id: 5000 + xatlar.length } })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  process.env.TG_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  process.env.TG_CHAT_BOT_TOKEN = '123456:SINOV_sinov_SINOV_sinov_SINOV'
})
const tozala = async () => {
  const d = await (await import('@/lib/tgchat/yozish')).drizzle()
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'tugilgan-sana:%'`)
  for (const t of ['officers', 'memberships']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_messages" WHERE "chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
}
afterAll(async () => {
  await tozala()
  server.close()
})

it('bot sanani so‘raydi, tasdiqlatib saqlaydi va tabrik ro‘yxatiga tushiradi', async () => {
  const { db, drizzle } = await import('@/lib/tgchat/yozish')
  const s = await import('@/lib/tgchat/tugilgan-sana')
  const { kelgan } = await import('@/lib/tgchat/kelgan')
  const { kunRoyxati } = await import('@/lib/tabrik/tugilgan/yubor')
  await db()
  await tozala()
  const d = await drizzle()
  for (let i = 1; i <= 8; i++) await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id") VALUES (${BOSH + i}, ${`${BOSH + i}`})`)
  let n = 0
  const rahbar = (i: number, post: string, ism = 'Odil', cert = true) =>
    d.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "patronymic", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_valid_until", "created_at")
      VALUES ('Sinov Rahbar', ${ism}, 'Sinov', 'Yusupovich', ${`+99894${BOSH + ++n}`}, 'Sinov OTT', '2026-01-01', ${sql.raw(`'${post}'`)}, ${sql.raw(cert ? `'qabul'` : `'yangi'`)}, ${BOSH + i}, ${cert ? `TS-R-${n}` : null}, '2099-01-01', '2026-12-25T10:00:00Z')`)
  await rahbar(1, 'yetakchi')
  await rahbar(1, 'yonalish') // bitta odam, ikki lavozim: bir marta so‘raladi
  await rahbar(2, 'fakultet') // sanasi a’zolik arizasida bor: so‘ralmaydi
  await d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "cert_no", "cert_valid_until") VALUES ('Sinov Odil', 'ODIL', 'SINOV', 2005, '2005-05-05', 'erkak', '+998930000000', 'Sinov OTT', ${BOSH + 2}, 'TS-A-1', '2099-01-01')`)
  await rahbar(3, 'yonalish')
  await rahbar(4, 'yonalish', 'Odil', false) // guvohnomasi yo‘q
  await rahbar(5, 'yonalish') // botni bloklagan
  await rahbar(6, 'fakyonalish') // Telegram vaqtincha javob bermaydi
  const biz = () => xatlar.filter((x) => +x.chat > BOSH && +x.chat < BOSH + 100)
  const oxirgi = (i: number) => biz().filter((x) => x.chat === `${BOSH + i}`).at(-1)
  let m = 100
  const yozdi = (i: number, text: string) => kelgan({ update_id: ++m, message: { message_id: m, date: 0, chat: { id: BOSH + i, type: 'private' }, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, text } } as never)
  const bosdi = (i: number, data: string) => kelgan({ update_id: ++m, callback_query: { id: `${m}`, from: { id: BOSH + i, is_bot: false, first_name: 'Sinov' }, data, message: { message_id: 7, date: 0, chat: { id: BOSH + i, type: 'private' } } } } as never)
  const sana = async (i: number) => (await d.execute(sql`SELECT "birth_date" b FROM "officers" WHERE "tg_chat_id" = ${BOSH + i} ORDER BY "id"`)).rows.map((x) => x.b)

  expect(await s.sanaSora(12)).toBe(0) // yoqilmagan
  await s.sorovYoqish('Sinov')
  expect(await s.sanaSora(22)).toBe(0) // kechasi yozilmaydi
  expect(biz()).toHaveLength(0)
  await s.sanaSora(12)
  expect(biz().map((x) => +x.chat - BOSH).sort()).toEqual([1, 3])
  expect(oxirgi(1)!.text).toMatch(/^Hurmatli Odil Yusupovich!/)
  uzilsin = false
  await s.sanaSora(12)
  await s.sanaSora(12)
  expect(biz().map((x) => +x.chat - BOSH).sort()).toEqual([1, 3, 6]) // uzilgani keyin yetdi, hech kimga takror emas

  await yozdi(1, '31.02.2004')
  expect(oxirgi(1)!.text).toMatch(/^Bunday sana yo‘q/)
  await yozdi(1, '2-yanvar 2004')
  expect(oxirgi(1)).toMatchObject({ text: 'Tug‘ilgan sanangiz: 2004-yil 2-yanvar. To‘g‘rimi?', tugma: ['b:h:20040102', 'b:q'] })
  expect(await sana(1)).toEqual([null, null]) // tasdiqlamaguncha saqlanmaydi
  await bosdi(1, 'b:h:20040102')
  expect(await sana(1)).toEqual(['2004-01-02', '2004-01-02'])
  expect((await kunRoyxati('2027-01-02')).filter((x) => x.chat === BOSH + 1)).toMatchObject([{ toifa: 'yetakchi', tug: '2004-01-02' }])
  // xatosini o‘zi tuzatadi
  await yozdi(1, '03.01.2004')
  await bosdi(1, 'b:h:20040103')
  expect(await sana(1)).toEqual(['2004-01-03', '2004-01-03'])

  // so‘ralmagan odamning sanasi va oddiy gap Kengashga savol bo‘lib boradi
  const kutmoqda = async (i: number) => (await d.execute(sql`SELECT "kut_at" IS NOT NULL k FROM "tg_chats" WHERE "id" = ${BOSH + i}`)).rows[0].k
  await yozdi(4, '15.03.2004')
  expect([await sana(4), await kutmoqda(4), await kutmoqda(1)]).toEqual([[null], true, false])
  await bosdi(4, 'b:h:20040315')
  expect(await sana(4)).toEqual([null])

  await bosdi(3, 'b:x')
  await d.execute(sql`UPDATE "tg_notices" SET "updated_at" = now() - interval '4 days' WHERE "key" LIKE 'tugilgan-sana:%'`)
  const oldin = biz().length
  await s.sanaSora(12)
  await s.sanaSora(12)
  expect(biz().slice(oldin).map((x) => +x.chat - BOSH)).toEqual([6]) // rad etgan va yozganlarga eslatilmaydi
  expect(oxirgi(6)!.text).toMatch(/hali yozmadingiz/)
  await yozdi(3, '15.03.2004') // fikri o‘zgardi
  await bosdi(3, 'b:h:20040315')
  expect(await sana(3)).toEqual(['2004-03-15'])
  expect(await s.sorovHolati()).toMatchObject({ yoqilgan: true, soralmagan: 0, kutilmoqda: 1, rad: 0, yozgan: 2 })
}, 120_000)
