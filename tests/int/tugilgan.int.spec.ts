// @vitest-environment node
import { createServer, type Server } from 'node:http'

import { sql } from '@payloadcms/db-postgres'
import sharp from 'sharp'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

import { faslOl, haftaKuni, izohOl, jinsOl, nechaYosh, oyKunlari, oyna } from '@/lib/tabrik/tugilgan/umumiy'

vi.mock('server-only', () => ({}))

describe('Tug‘ilgan kun sanalari', () => {
  it('29-fevralda tug‘ilganlar oddiy yilda 28-fevralda, kabisa yilida o‘z kunida tabriklanadi', () => {
    expect(oyKunlari('2027-02-28')).toEqual(['02-28', '02-29'])
    expect(oyKunlari('2028-02-28')).toEqual(['02-28'])
    expect(oyKunlari('2028-02-29')).toEqual(['02-29'])
    expect(haftaKuni('2004-02-29', '2027-02-28')).toBe('yakshanba')
  })
  it('1-yanvardan oldingi kunlar tabriklanmaydi, keyin 5 kungacha orqaga qaraladi', () => {
    expect(oyna('2027-01-02')).toEqual(['2027-01-01', '2027-01-02'])
    expect(oyna('2027-03-10')).toEqual(['2027-03-05', '2027-03-06', '2027-03-07', '2027-03-08', '2027-03-09', '2027-03-10'])
  })
  it('yosh, fasl, hafta kuni, jins va izoh', () => {
    expect(nechaYosh('2007-12-31', '2027-12-31')).toBe(20)
    expect([faslOl('2000-12-01'), faslOl('2000-02-29'), faslOl('2000-03-01'), faslOl('2000-08-31'), faslOl('2000-11-30')]).toEqual(['qish', 'qish', 'bahor', 'yoz', 'kuz'])
    expect(haftaKuni('2001-01-01', '2027-01-01')).toBe('juma')
    expect([jinsOl(null, 'Anvar qizi'), jinsOl(null, 'Rustamovna'), jinsOl(null, 'Yusupovich'), jinsOl('ayol', '')]).toEqual(['ayol', 'ayol', 'erkak', 'ayol'])
    expect(izohOl('2027-01-01', '2027-01-02')).toMatch(/^Kechagi tug‘ilgan kuningiz/)
    expect(izohOl('2027-01-02', '2027-01-02')).toMatch(/^Tug‘ilgan kuningiz muborak/)
  })
})

const BOSH = 980000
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
      javob(200, { ok: true, result: { message_id: yetdi.length, photo: [{ file_id: `tk-${chat}-${yetdi.length}`, width: 1080, height: 1920 }] } })
    })
  })
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r))
  process.env.TG_API = `http://127.0.0.1:${(server.address() as { port: number }).port}`
  process.env.TG_CHAT_BOT_TOKEN = '123456:SINOV_sinov_SINOV_sinov_SINOV'
})
const tozala = async () => {
  const d = await (await import('@/lib/tgchat/yozish')).drizzle()
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'tugilgan:%'`)
  for (const t of ['officers', 'memberships', 'volunteers']) await d.execute(sql`DELETE FROM ${sql.raw(`"${t}"`)} WHERE "tg_chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_messages" WHERE "chat_id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${BOSH} AND ${BOSH + 99}`)
}
afterAll(async () => {
  await tozala()
  server.close()
})

/** Toshkent vaqti bilan */
const vaqt = (s: string) => new Date(`${s}:00+05:00`)

it('har kuni shu kuni tug‘ilganlarga bir martadan boradi', async () => {
  const { db, drizzle } = await import('@/lib/tgchat/yozish')
  const y = await import('@/lib/tabrik/tugilgan/yubor')
  await db()
  await tozala()
  const d = await drizzle()
  const biz = () => yetdi.map((x) => x.chat).filter((x) => +x >= BOSH && +x < BOSH + 100)
  for (let i = 1; i <= 12; i++) await d.execute(sql`INSERT INTO "tg_chats" ("id", "chat_id", "blocked") VALUES (${BOSH + i}, ${`${BOSH + i}`}, ${i === 4})`)
  let n = 0
  const azo = (i: number, tug: string, o: { ism?: string; bekor?: boolean; muddat?: string; qoshilgan?: string; jins?: string } = {}) =>
    d.execute(sql`INSERT INTO "memberships" ("name", "first_name", "last_name", "patronymic", "birth_year", "birth_date", "gender", "phone", "place", "tg_chat_id", "cert_no", "cert_valid_until", "cert_revoked_at", "created_at")
      VALUES (${`Sinov ${o.ism ?? 'Odil'}`}, ${o.ism ?? 'ODIL'}, 'SINOV', 'YUSUPOVICH', ${+tug.slice(0, 4)}, ${tug}, ${o.jins ?? 'erkak'}::enum_memberships_gender, ${`+99893${BOSH + ++n}`}, 'Sinov OTT', ${BOSH + i}, ${`TK-A-${n}`}, ${o.muddat ?? '2099-01-01'}, ${o.bekor ? sql`now()` : sql`NULL`}, ${o.qoshilgan ?? '2026-12-25T10:00:00Z'}::timestamptz)`)
  const rahbar = (i: number, post: string, ism = 'Odil') =>
    d.execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "patronymic", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_valid_until", "created_at")
      VALUES ('Sinov Rahbar', ${ism}, 'Sinov', 'Yusupovich', ${`+99894${BOSH + ++n}`}, 'Sinov OTT', '2026-01-01', ${sql.raw(`'${post}'`)}, 'qabul', ${BOSH + i}, ${`TK-R-${n}`}, '2099-01-01', '2026-12-25T10:00:00Z')`)
  await azo(1, '2007-01-01') // kecha tug‘ilgan kuni edi
  await azo(2, '2006-01-02')
  await rahbar(2, 'yetakchi') // o‘sha odamning o‘zi yetakchi: bitta, yetakchilar tabrigi
  await azo(3, '2005-01-02', { ism: 'Nilufar', jins: 'ayol' })
  await azo(3, '2008-01-02', { ism: 'Odil' }) // bitta Telegramda oilaning ikki a’zosi
  await azo(4, '2005-01-02') // botni bloklagan
  await azo(5, '2005-01-02', { bekor: true })
  await azo(6, '2005-01-02') // yuborish paytida blok chiqadi
  await azo(7, '2005-01-02') // birinchi urinishda Telegram ishlamaydi
  await azo(8, '2005-01-03') // ertaga
  await azo(9, '2005-01-01', { qoshilgan: '2027-01-02T08:00:00+05:00' }) // tug‘ilgan kunidan keyin a’zo bo‘lgan: kechikkan tabrik boradi
  await azo(10, '2005-06-10')
  await rahbar(10, 'fakultet', 'Boshqa') // ismi boshqa: sanasi begona yozuvdan olinmaydi
  await azo(11, '2004-12-31') // 2027-yildan oldingi kun

  const r = await y.kunRoyxati('2027-01-02')
  const biznikilar = r.filter((x) => x.chat >= BOSH && x.chat < BOSH + 100)
  expect(biznikilar.map((x) => [x.chat - BOSH, x.toifa, x.holat]).sort()).toEqual([[2, 'yetakchi', 'navbat'], [3, 'azo', 'navbat'], [3, 'azo', 'navbat'], [4, 'azo', 'blok'], [6, 'azo', 'navbat'], [7, 'azo', 'navbat']])
  expect((await y.kunRoyxati('2027-06-10')).filter((x) => x.chat === BOSH + 10).map((x) => x.toifa)).toEqual(['azo'])

  // yoqilmaguncha va kechasi hech kimga bormaydi
  await y.tugilganTarqat(vaqt('2027-01-02T10:00'))
  expect(biz()).toEqual([])
  await y.tugilganYoqish('Sinov')
  await y.tugilganTarqat(vaqt('2027-01-02T07:30'))
  await y.tugilganTarqat(vaqt('2027-01-02T21:00'))
  expect(biz()).toEqual([])

  await y.tugilganTarqat(vaqt('2027-01-02T10:00'))
  uzilsin = false
  await y.tugilganTarqat(vaqt('2027-01-02T10:01'))
  await Promise.all([y.tugilganTarqat(vaqt('2027-01-02T10:02')), y.tugilganTarqat(vaqt('2027-01-02T10:02'))])
  expect(biz().sort()).toEqual([1, 2, 3, 3, 7, 9].map((i) => `${BOSH + i}`))
  expect(yetdi.find((x) => x.chat === `${BOSH + 1}`)!.izoh).toMatch(/^Ke(ch|ç)agi/) // imlo-ok: bot izohni yangi alifboda yuboradi
  const m = await sharp(yetdi[0].rasm).metadata()
  expect([m.width, m.height, m.format]).toEqual([1080, 1920, 'jpeg'])

  // ertasi kuni faqat yangilari
  await y.tugilganTarqat(vaqt('2027-01-03T09:00'))
  expect(biz().slice(6)).toEqual([`${BOSH + 8}`])
  // keyingi yili yana boradi (31-dekabrdagi ham, 5 kun ichida), to‘xtatilsa — bormaydi
  await y.tugilganOchirish()
  await y.tugilganTarqat(vaqt('2028-01-03T09:00'))
  expect(biz()).toHaveLength(7)
  await y.tugilganYoqish('Sinov')
  await y.tugilganTarqat(vaqt('2028-01-03T09:00'))
  expect(biz().slice(7).sort()).toEqual([1, 2, 3, 3, 7, 8, 9, 11].map((i) => `${BOSH + i}`))

  // suhbatda rasmi bilan ko‘rinadi, guvohnomasi bekor bo‘lmaydi
  expect((await d.execute(sql`SELECT count(*)::int n FROM "tg_messages" WHERE "chat_id" = ${BOSH + 8} AND "dir" = 'out'`)).rows[0].n).toBe(2)
  expect((await d.execute(sql`SELECT "cert_revoked_at" FROM "memberships" WHERE "tg_chat_id" = ${BOSH + 6}`)).rows[0].cert_revoked_at).toBeNull()
  expect((await y.tugilganHolati()).yoqilgan).toBe(true)
  expect((await y.kunlarSoni('2027-01-01', 3)).map((x) => x.sana)).toEqual(['2027-01-01', '2027-01-02', '2027-01-03'])
}, 60_000)
