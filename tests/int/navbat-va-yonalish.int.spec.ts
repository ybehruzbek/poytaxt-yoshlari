// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { qaytaUrin } from './qayta-urin'

// savollar ro‘yxati Next keshidan o‘qiladi, sinovda u yo‘q
vi.mock('@/lib/cms/aloqa', () => ({ getFaqs: async () => ({ bot: [] }) }))

type Sorov = { amal: string; b: Record<string, unknown> }
const ketgan: Sorov[] = []
let rad: (s: Sorov) => number = () => 0
let raqam = 1000
process.env.TG_CHAT_BOT_TOKEN = `1:${'a'.repeat(30)}`
vi.stubGlobal('fetch', async (u: string, o: RequestInit) => {
  const s = { amal: u.split('/').at(-1)!, b: o.body instanceof FormData ? Object.fromEntries(o.body.entries()) : JSON.parse(String(o.body)) } as Sorov
  const kod = rad(s)
  if (kod) return new Response(JSON.stringify({ ok: false, description: 'rad' }), { status: kod })
  ketgan.push(s)
  return new Response(JSON.stringify({ ok: true, result: { message_id: ++raqam } }))
})
const { kelgan } = await import('@/lib/tgchat/kelgan')
const { chatYoz, drizzle, matnYubor, db } = await import('@/lib/tgchat/yozish')
const { arizalarniOtkaz } = await import('@/lib/yetakchi/otkazish')
const { volTakrormi } = await import('@/lib/guvohnoma/volontyor-ariza')
const { botdan, matnBolak } = await import('@/lib/yetakchi/suhbat')
const { shaxsiyXabar } = await import('@/lib/tgchat/stol-eslatma')

const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const PLACE = 'Navbat sinovi OTT'
const PLACE2 = 'Navbat sinovi yetakchisiz OTT'
const [ODAM, AZO, YET] = [991551, 991552, 991553]
const id: Record<number, number> = {}
let msg = 0
type Qosh = Record<string, unknown>
const xabar = (kim: number, x: Qosh) => kelgan({ update_id: ++msg, message: { message_id: ++msg, chat: { id: kim, type: 'private' }, from: { id: kim, first_name: `Sinov${kim}` }, ...x } } as never)
const tugma = (kim: number, data: string) => kelgan({ update_id: ++msg, callback_query: { id: String(++msg), from: { id: kim, first_name: `Sinov${kim}` }, data, message: { message_id: 1, chat: { id: kim, type: 'private' } } } } as never)
const chat = async (kim: number) => (await q(sql`SELECT "kut_at" IS NOT NULL AS kut, "unread"::int AS unread, "yt_rejim" AS rejim, "phone", "yt_qoralama" AS qoralama FROM "tg_chats" WHERE "chat_id" = ${String(kim)}`))[0]
const kengashga = async (kim: number) => (await q(sql`SELECT "text", "file_id" FROM "tg_messages" WHERE "chat_id" = ${id[kim]} AND "dir" = 'in' ORDER BY "id"`)).map((x) => x.text || x.file_id)
const yetakchiga = async () => (await q(sql`SELECT m."text", m."file_id" AS fayl, t."kind"::text AS kind FROM "leader_messages" m JOIN "leader_threads" t ON t."id" = m."thread_id" WHERE t."place" = ${PLACE} ORDER BY m."id"`))
const matnlar = (kim: number) => ketgan.filter((s) => String(s.b.chat_id) === String(kim)).map((s) => String(s.b.text ?? s.b.caption ?? ''))

const tozala = () => qaytaUrin(tozalash)
async function tozalash() {
  const chatlar = sql`(SELECT "id" FROM "tg_chats" WHERE "chat_id" IN (${String(ODAM)}, ${String(AZO)}, ${String(YET)}))`
  await q(sql`DELETE FROM "leader_messages" WHERE "thread_id" IN (SELECT "id" FROM "leader_threads" WHERE "place" = ${PLACE})`)
  await q(sql`DELETE FROM "leader_threads" WHERE "place" = ${PLACE}`)
  await q(sql`DELETE FROM "tg_notices" WHERE "key" IN (SELECT 'elon:' || "id" || ':' || ${id[AZO] ?? 0}::int FROM "leader_posts" WHERE "place" = ${PLACE})`)
  await q(sql`DELETE FROM "leader_posts" WHERE "place" = ${PLACE}`)
  await q(sql`DELETE FROM "level_requests" WHERE "place" IN (${PLACE}, ${PLACE2})`)
  await q(sql`DELETE FROM "officers" WHERE "place" IN (${PLACE}, ${PLACE2})`)
  await q(sql`DELETE FROM "memberships" WHERE "place" = ${PLACE}`)
  await q(sql`DELETE FROM "volunteers" WHERE "place" = ${PLACE}`)
  await q(sql`DELETE FROM "tg_navbat" WHERE "chat_id" IN ${chatlar}`)
  await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN ${chatlar}`)
  await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" IN (${String(ODAM)}, ${String(AZO)}, ${String(YET)})`)
}

beforeAll(async () => {
  await db()
  await tozala()
  for (const k of [ODAM, AZO, YET]) id[k] = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "name", "phone") VALUES (${String(k)}, ${`Sinov${k}`}, ${`+99890${k}0`}) RETURNING "id"`))[0].id)
  await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "appointed_at", "cert_no", "cert_issued_at", "cert_valid_until", "tg_chat_id")
    VALUES ('qabul', 'yetakchi', 'Sinov Yetakchi', 'Sinov', 'Yetakchi', '+998907730000', ${PLACE}, '2026-01-01', 'NAVSINOV-Y-1', '2026-12-01', '2099-01-01', ${id[YET]})`)
  await q(sql`INSERT INTO "memberships" ("status", "name", "birth_year", "phone", "place", "band", "cert_no", "cert_issued_at", "cert_valid_until", "level", "tg_chat_id")
    VALUES ('qabul', 'Sinov Azo', 2005, '+998907720000', ${PLACE}, 'talaba', 'NAVSINOV-A-1', '2026-12-01', '2099-01-01', 'azo', ${id[AZO]})`)
})
beforeEach(async () => {
  rad = () => 0
  ketgan.length = 0
  await q(sql`DELETE FROM "leader_messages" WHERE "thread_id" IN (SELECT "id" FROM "leader_threads" WHERE "place" = ${PLACE})`)
  await q(sql`DELETE FROM "leader_threads" WHERE "place" = ${PLACE}`)
  for (const k of [ODAM, AZO, YET]) {
    await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" = ${id[k]}`)
    await q(sql`UPDATE "tg_chats" SET "kut_at" = NULL, "unread" = 0, "yt_rejim" = NULL, "yt_rejim_at" = NULL, "yt_qoralama" = NULL, "yt_fayl" = NULL WHERE "id" = ${id[k]}`)
  }
})
afterAll(tozala)
const rejim = (kim: number, r: string) => q(sql`UPDATE "tg_chats" SET "yt_rejim" = ${r}, "yt_rejim_at" = now() WHERE "id" = ${id[kim]}`)

describe('savol navbatdan tushib qolmaydi', () => {
  it('suhbat yozuvi shu lahzada yangilansa ham savol kutaveradi', async () => {
    for (let i = 0; i < 12; i++) {
      await q(sql`UPDATE "tg_chats" SET "kut_at" = NULL, "unread" = 0 WHERE "id" = ${id[ODAM]}`)
      await Promise.all([xabar(ODAM, { text: `Savolim bor ${i}` }), chatYoz(id[ODAM], { phone: '+998907710000' }), chatYoz(id[ODAM], { mavzu: 'boshqa' })])
      expect(await chat(ODAM)).toMatchObject({ kut: true, unread: 1 })
    }
  })
  it('“/” bilan boshlangan savol navbatga tushadi, buyruqning o‘zi tushmaydi', async () => {
    await xabar(ODAM, { text: '/help' })
    expect(await chat(ODAM)).toMatchObject({ kut: false })
    expect(matnlar(ODAM).join()).not.toContain('qabul qilindi')
    expect(await kengashga(ODAM)).toEqual([])
    await xabar(ODAM, { text: '/yordam guvohnomam hali kelmadi' })
    expect(await chat(ODAM)).toMatchObject({ kut: true })
    expect(matnlar(ODAM).join()).toContain('qabul qilindi')
  })
  it('“qabul qilindi” minnatdorlikdan keyingi birinchi savolga ham aytiladi va 12 soatda takrorlanmaydi', async () => {
    await xabar(ODAM, { text: 'rahmat' })
    await xabar(ODAM, { text: 'Menga guvohnoma kelmadi' })
    await xabar(ODAM, { text: 'Qachon keladi' })
    expect(matnlar(ODAM).filter((t) => t.includes('qabul qilindi'))).toHaveLength(1)
  })
  it('murojaatga rasmiy javob boshqa savolni navbatdan chiqarmaydi, oddiy javob chiqaradi', async () => {
    await xabar(ODAM, { text: 'Menga guvohnoma kelmadi' })
    const c = await (await db()).findByID({ collection: 'tg-chats', id: id[ODAM], depth: 0, overrideAccess: true })
    await matnYubor(c, '5-raqamli murojaatingizga javob', 'Xodim', [], true)
    expect(await chat(ODAM)).toMatchObject({ kut: true })
    await matnYubor(c, 'Guvohnoma yuborildi', 'Xodim')
    expect(await chat(ODAM)).toMatchObject({ kut: false })
  })
  it('tahrirlangan xabarning ikkala matni ham ko‘rinadi', async () => {
    await xabar(ODAM, { text: 'Ismim Ali' })
    const m = { message_id: msg, chat: { id: ODAM, type: 'private' }, from: { id: ODAM } }
    for (const text of ['Ismim Vali', 'Ismim Vali', 'Ismim G‘ani']) await kelgan({ update_id: ++msg, edited_message: { ...m, text } } as never)
    expect(await kengashga(ODAM)).toEqual(['Ismim Ali\n\nTahrirlangan matni: Ismim G‘ani'])
  })
  it('bitta xodim botni bloklasa, keyingisiga eslatma boradi', async () => {
    const kalitlar = new Set<string>()
    const users = [{ id: 1, tgId: '1', tgXabar: true, role: 'admin', tgSozlama: { vaqt: [], darhol: ['suh'] } }, { id: 2, tgId: '2', tgXabar: true, role: 'admin', tgSozlama: { vaqt: [], darhol: ['suh'] } }]
    const p = await db()
    const asl = p.find
    p.find = (async () => ({ docs: users })) as never
    rad = (s) => (String(s.b.chat_id) === '1' ? 403 : 0)
    const yur = () => shaxsiyXabar(async () => [{ bolim: 'suhbat', qaror: 'suh', kalit: 'suhbat:1', sarlavha: 'Botga xabar keldi', qatorlar: [], yol: '' }], async (l) => new Set(l.filter((k) => !kalitlar.has(k) && kalitlar.add(k))), async (l) => l.forEach((k) => kalitlar.delete(k)), new Date('2027-01-05T10:45:00Z'))
    await yur()
    await yur()
    p.find = asl
    expect(matnlar(2)).toHaveLength(1)
  })
})

describe('arizalar egasiz qolmaydi', () => {
  it('yetakchisi qolmagan OTTdagi ariza Kengashga qaytadi, yetakchisi bori tegilmaydi', async () => {
    for (const [i, p] of [PLACE, PLACE2].entries()) {
      await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "appointed_at") VALUES ('tavsiya', 'yonalish', ${`K${i}`}, 'K', 'K', '+998900000001', ${p}, '2026-01-01')`)
      await q(sql`INSERT INTO "level_requests" ("status", "name", "place", "from", "level", "text") VALUES ('tavsiya', ${`B${i}`}, ${p}, 'azo', 'faol', 'x')`)
    }
    await arizalarniOtkaz()
    const h = async (t: 'officers' | 'level_requests', p: string) => (await q(sql`SELECT "status"::text AS s FROM ${sql.identifier(t)} WHERE "place" = ${p} AND "name" IN ('K0', 'K1', 'B0', 'B1')`)).map((x) => x.s)
    for (const t of ['officers', 'level_requests'] as const) {
      expect(await h(t, PLACE)).toEqual(['tavsiya'])
      expect(await h(t, PLACE2)).toEqual(['yangi'])
    }
    // yangi yetakchi kelgach, ariza unga o‘tadi
    await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "appointed_at", "cert_no", "cert_valid_until") VALUES ('qabul', 'yetakchi', 'Y', 'Y', 'Y', '+998900000002', ${PLACE2}, '2026-01-01', 'NAVSINOV-Y-2', '2099-01-01')`)
    await arizalarniOtkaz()
    expect(await h('officers', PLACE2)).toEqual(['tavsiya'])
  })
  it('rad etilgan yoki bekor qilingan volontyorning qayta arizasi yangi hisoblanadi', async () => {
    const tel = '+998900009911'
    const qosh = (s: string, no: string | null, bekor = false) => q(sql`INSERT INTO "volunteers" ("status", "name", "birth_year", "phone", "place", "dirs", "cert_no", "cert_revoked_at") VALUES (${s}::"enum_volunteers_status", 'V', 2000, ${tel}, ${PLACE}, 'x', ${no}, ${bekor ? new Date().toISOString() : null}::timestamptz)`)
    expect(await volTakrormi(tel)).toBe(false)
    await qosh('rad', null)
    await qosh('qabul', 'NAVSINOV-V-1', true)
    expect(await volTakrormi(tel)).toBe(false)
    await qosh('yangi', null)
    expect(await volTakrormi(tel)).toBe(true)
  })
})

describe('xabar noto‘g‘ri odamga ketmaydi', () => {
  it('stiker hech kimga uzatilmaydi va murojaat ochmaydi', async () => {
    await rejim(AZO, 'mur:ariza')
    await xabar(AZO, { sticker: {} })
    expect(await yetakchiga()).toEqual([])
    expect(await kengashga(AZO)).toEqual([])
    expect((await chat(AZO)).rejim).toBe('mur:ariza')
    await xabar(ODAM, { pinned_message: {} })
    expect(matnlar(ODAM)).toEqual([])
  })
  it('murojaat albomi bitta murojaatga tushadi, izoh ikkinchi faylda bo‘lsa ham', async () => {
    await rejim(AZO, 'mur:ariza')
    const r = (n: string, caption?: string) => xabar(AZO, { media_group_id: 'alb1', photo: [{ file_id: n }], caption })
    await Promise.all([r('r1'), r('r2', 'Yotoqxonada isitish ishlamayapti, yordam bering'), r('r3')])
    await r('r4') // kechikib kelgani
    const l = await yetakchiga()
    expect(l.map((x) => x.fayl).sort()).toEqual(['r1', 'r2', 'r3', 'r4'])
    expect(l.filter((x) => String(x.text).includes('isitish'))).toHaveLength(1)
    expect(new Set(l.map((x) => x.kind))).toEqual(new Set(['murojaat']))
    expect(await q(sql`SELECT 1 FROM "leader_threads" WHERE "place" = ${PLACE}`)).toHaveLength(1)
    expect(await kengashga(AZO)).toEqual([])
  })
  it('tasdiq xabari bormasa, murojaat Kengashga ham tushib qolmaydi', async () => {
    await rejim(AZO, 'mur:shikoyat')
    rad = (x) => (String(x.b.chat_id) === String(AZO) ? 502 : 0)
    // xato qaytsa, Telegram xabarni qayta yuborardi va u rejimsiz, ya’ni Kengashga kelardi
    await expect(xabar(AZO, { text: 'Darslar jadvali bilan muammo bor, yordam bering' })).resolves.toBeUndefined()
    expect(await yetakchiga()).toHaveLength(1)
    expect(await kengashga(AZO)).toEqual([])
  })
  it('kod, telefon raqami, kontakt va joylashuv yetakchiga bormaydi; guvohnoma raqami boradi', async () => {
    await rejim(AZO, 'yoz')
    await xabar(AZO, { text: '123456' })
    await rejim(AZO, 'yoz')
    await xabar(AZO, { text: '+998 90 123 45 67' })
    await xabar(AZO, { location: { latitude: 41, longitude: 69 } })
    await xabar(AZO, { contact: { phone_number: '+998901112233', user_id: 5 } })
    expect(await yetakchiga()).toEqual([])
    expect(await chat(AZO)).toMatchObject({ kut: false })
    await xabar(AZO, { text: '2026-00123' })
    expect((await yetakchiga()).map((x) => x.text)).toEqual(['2026-00123'])
  })
  it('telefon raqami fayl izohi yoki tahrir orqali ham yetakchiga o‘tmaydi', async () => {
    await rejim(AZO, 'yoz')
    await xabar(AZO, { photo: [{ file_id: 'rs' }], caption: '+998 90 123 45 67' })
    await xabar(AZO, { text: 'Assalomu alaykum' })
    const tahrir = (text: string) => kelgan({ update_id: ++msg, edited_message: { message_id: oxirgi, chat: { id: AZO, type: 'private' }, from: { id: AZO }, text } } as never)
    const oxirgi = msg
    await tahrir('+998 90 123 45 67')
    const l = (await yetakchiga()).map((x) => String(x.text))
    expect(l).toEqual(['[telefon raqami]', 'Assalomu alaykum\n\nTahrirlangan matni: [telefon raqami]'])
    await q(sql`UPDATE "leader_threads" SET "status" = 'yopildi' WHERE "place" = ${PLACE}`)
    await tahrir('Yopilgandan keyin')
    expect((await yetakchiga()).map((x) => String(x.text)).join()).not.toContain('keyin')
  })
  it('eski “Ha, yuborilsin” tugmasi keyingi qoralamani yubormaydi; natija oxirida aytiladi', async () => {
    const tugmasi = () => JSON.stringify(ketgan.at(-1)!.b).match(/y:e:ha:\w+/)![0]
    await rejim(YET, 'elon')
    await xabar(YET, { text: 'Birinchi xabar matni' })
    const eski = tugmasi()
    await rejim(YET, 'elon')
    await xabar(YET, { text: 'Ikkinchi xabar matni' })
    const yangi = tugmasi()
    await tugma(YET, eski)
    expect(await q(sql`SELECT 1 FROM "leader_posts" WHERE "place" = ${PLACE}`)).toHaveLength(0)
    await tugma(YET, yangi)
    await vi.waitFor(() => expect(matnlar(YET).join()).toContain('Xabar yetkazildi: 1 / 1'), 8000)
    expect(matnlar(AZO).join()).toMatch(/Ikkin\S+ xabar matni/)
  })
  it('ko‘rinishi yuborilmagan e’lon Kengashga tushmaydi', async () => {
    await rejim(YET, 'elon')
    rad = () => 502
    await expect(xabar(YET, { text: 'Uchinchi xabar matni' })).rejects.toThrow()
    expect(await chat(YET)).toMatchObject({ rejim: 'elon', qoralama: null })
  })
})

describe('xabar to‘liq yetib boradi', () => {
  const c = { id: 1, chatId: '991559' } as never
  it('uzun matn qirqilmaydi, emoji uzilmaydi', async () => {
    const uzun = 'so‘z '.repeat(900).trim()
    expect(matnBolak(uzun, 3000, 3500).join(' ')).toBe(uzun)
    expect(matnBolak('😀'.repeat(20), 15).join('')).toBe('😀'.repeat(20))
    expect(matnBolak('😀'.repeat(20), 15).every((x) => !/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/.test(x))).toBe(true)
    expect(matnBolak('', 10)).toEqual([''])
    const r = await botdan(c, 'Bosh', 'Oxir', { text: 'a'.repeat(1500), fayl: { id: 'f', tur: 'rasm' } }, [{ text: 'T', callback_data: 't' }])
    expect(ketgan.map((s) => s.amal)).toEqual(['sendPhoto', 'sendMessage'])
    expect(ketgan[0].b.reply_markup).toBeUndefined()
    expect(String(ketgan[1].b.text)).toContain('a'.repeat(1500))
    expect(r.copy).toBe(`991559:${raqam}`)
  })
  it('dumaloq video va musiqa o‘z turida yuboriladi', async () => {
    rad = (s) => (s.amal === 'sendVideo' || s.amal === 'sendVoice' ? 400 : 0)
    await botdan(c, 'Bosh', '', { text: '', fayl: { id: 'v', tur: 'video' } }, [])
    await botdan(c, 'Bosh', '', { text: '', fayl: { id: 'm', tur: 'ovoz' } }, [])
    expect(ketgan.map((s) => s.amal)).toEqual(['sendVideoNote', 'sendMessage', 'sendAudio'])
  })
})
