// @vitest-environment node
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { qaytaUrin } from './qayta-urin'

vi.mock('next/server', () => ({ after: () => undefined }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined, unstable_cache: (f: unknown) => f, revalidateTag: () => undefined }))
vi.mock('@/lib/boshqaruv/keyin', () => ({ after: () => undefined, revalidatePath: () => undefined }))
// a’zolik guvohnomasining rasmi bu sinovda chizilmaydi
vi.mock('@/lib/tgchat/guvohnoma', async (asl) => ({ ...(await asl<object>()), guvohnomaYubor: async () => true }))
vi.mock('@/lib/cms/imkoniyatlar', () => ({ getVolDirs: async () => [] }))
vi.mock('@/lib/boshqaruv/auth', async () => {
  const { getPayload } = await import('payload')
  return { getUser: async () => ({ id: 1, role: rol.v, name: 'Sinov xodimi' }), telegramSessiya: async () => false, getPayloadClient: async () => getPayload({ config: (await import('@/payload.config')).default }) }
})
const rol = vi.hoisted(() => ({ v: 'admin' }))
const ketgan: string[] = []
let raqam = 5000
process.env.TG_CHAT_BOT_TOKEN = `1:${'a'.repeat(30)}`
vi.stubGlobal('fetch', async (u: string, o: RequestInit) => {
  if (u.endsWith('sendMessage')) ketgan.push(JSON.parse(String(o.body)).text)
  return new Response(JSON.stringify({ ok: true, result: { message_id: ++raqam } }))
})

const { setInboxStatus, setMemberLevel } = await import('@/lib/boshqaruv/inbox-actions')
const { suratlarKorildi, suratQaytar, suratRad } = await import('@/lib/boshqaruv/surat-actions')
const { yutuqRad } = await import('@/lib/boshqaruv/yutuq-actions')
const { volBekor } = await import('@/lib/boshqaruv/volontyor-actions')
const { tadbirlariniKochir, yangiGuvohnoma } = await import('@/lib/guvohnoma/takror')
const { tasdiqlaYadro } = await import('@/lib/guvohnoma/rahbar-qaror')
const { arizaTasdiqla } = await import('@/lib/yetakchi/orin')
const { muddatEslat, muddatMatni } = await import('@/lib/guvohnoma/muddat-eslatma')
const { bugunSana, nuqtali, vakolatOxiri } = await import('@/lib/guvohnoma/muddat')
const { ruscha } = await import('@/lib/til/ruscha')
const { toxtaganlar } = await import('@/lib/iz')
const { db, drizzle } = await import('@/lib/tgchat/yozish')

const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const J = 'Qaror sinovi OTT'
const kun = (n: number) => bugunSana(new Date(Date.now() + n * 86_400_000))
const CH = ['991661', '991662']
let [c1, c2] = [0, 0]
let surat: number | null = null
const chatlar = sql`(SELECT "id" FROM "tg_chats" WHERE "chat_id" IN ('991661', '991662'))`

const tozala = () => qaytaUrin(tozalash)
async function tozalash() {
  await q(sql`DELETE FROM "xodim_jurnali" WHERE "kim" = 'Sinov xodimi'`)
  await q(sql`DELETE FROM "tg_notices" WHERE "key" LIKE 'muddat:%' AND split_part("key", ':', 3) IN (SELECT "id"::text FROM "officers" WHERE "place" = ${J} UNION SELECT "id"::text FROM "volunteers" WHERE "place" = ${J})`)
  await q(sql`DELETE FROM "level_requests" WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "achievements" WHERE "chat_id" IN ${chatlar}`)
  for (const t of ['volunteers', 'officers', 'memberships']) await q(sql`DELETE FROM ${sql.identifier(t)} WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "membership_photos" WHERE "filename" LIKE 'qarorsinov%'`)
  await q(sql`DELETE FROM "tg_navbat" WHERE "chat_id" IN ${chatlar}`)
  await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN ${chatlar}`)
  await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" IN ('991661', '991662')`)
}
beforeEach(async () => {
  await db()
  await tozala()
  ;[c1, c2] = await Promise.all(CH.map(async (x) => Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "phone") VALUES (${x}, ${`+998${x}000`}) RETURNING "id"`))[0].id)))
  await yangiSurat(99) // rahbar guvohnomasi faqat suratli beriladi
  ketgan.length = 0
  surat = null
})
afterAll(tozala)

const vol = async (o: { status?: string; no?: string; bekor?: boolean; muddat?: string; chat?: number | null; gacha?: string } = {}) =>
  Number((await q(sql`INSERT INTO "volunteers" ("status", "name", "last_name", "first_name", "patronymic", "gender", "birth_year", "birth_date", "phone", "place", "region", "dirs", "direction", "photo_id", "tg_chat_id", "cert_no", "cert_revoked_at", "cert_valid_until")
    VALUES (${o.status ?? 'yangi'}::"enum_volunteers_status", 'Qarorov Sinov', 'Qarorov', 'Sinov', 'Ali o‘g‘li', 'erkak', 2003, '2003-03-03', '+998900006611', ${J}, 'Toshkent shahri', 'Ekologiya', 'Ekologiya', ${surat}, ${o.chat === undefined ? c1 : o.chat}, ${o.no ?? null}, ${o.bekor ? new Date().toISOString() : null}::timestamptz, ${o.gacha ?? (o.no ? kun(200) : null)}) RETURNING "id"`))[0].id)
const yangiSurat = async (n: number) => Number((await q(sql`INSERT INTO "membership_photos" ("filename", "mime_type", "filesize") VALUES (${`qarorsinov${n}.jpg`}, 'image/jpeg', 10) RETURNING "id"`))[0].id)
const azo = async (o: { no: string; level?: string; bekor?: boolean; qayta?: boolean; photo?: number; chat?: number }) =>
  Number((await q(sql`INSERT INTO "memberships" ("status", "name", "last_name", "first_name", "birth_year", "birth_date", "phone", "place", "cert_no", "cert_issued_at", "cert_valid_until", "level", "tg_chat_id", "cert_revoked_at", "cert_reissue", "photo_id")
    VALUES ('qabul', 'Qarorov Sinov', 'Qarorov', 'Sinov', 2003, '2003-03-03', '+998900006612', ${J}, ${o.no}, '2026-12-01', '2034-03-02', ${o.level ?? 'azo'}::"enum_memberships_level", ${o.chat ?? c1}, ${o.bekor ? new Date().toISOString() : null}::timestamptz, ${!!o.qayta}, ${o.photo ?? null}) RETURNING "id"`))[0].id)
const rahbar = async (o: { post?: string; no?: string; status?: string; gacha?: string; review?: string; sana?: string }) =>
  Number((await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "unit", "appointed_at", "cert_token", "cert_code", "cert_no", "cert_valid_until", "cert_issued_at", "tg_chat_id", "birth_date", "birth_region", "photo_id", "leader_review")
    VALUES (${o.status ?? 'yangi'}::"enum_officers_status", ${o.post ?? 'yetakchi'}::"enum_officers_post", 'Qarorov Sinov', 'Qarorov', 'Sinov', '+998900006613', ${J}, ${o.post ? 'Ekologiya' : null}, ${o.sana ?? kun(-5)}, md5(random()::text), substr(md5(random()::text), 1, 8), ${o.no ?? null}, ${o.gacha ?? null}, ${o.no ? '2024-08-01' : null}, ${c1}, '2004-03-15', 'Toshkent shahri', (SELECT max("id") FROM "membership_photos" WHERE "filename" = 'qarorsinov99.jpg'), ${o.review ?? null}::"enum_officers_leader_review") RETURNING "id"`))[0].id)
const ol = async (t: string, id: number) => (await q(sql`SELECT * FROM ${sql.identifier(t)} WHERE "id" = ${id}`))[0]

describe('ikki xodimning bir vaqtdagi qarori', () => {
  it('volontyor: bir vaqtda qabul va rad qilinsa, faqat bittasi o‘tadi', async () => {
    surat = await yangiSurat(1)
    for (let i = 0; i < 4; i++) {
      const id = await vol()
      const r = await Promise.all([setInboxStatus('volunteers', id, 'qabul', '', 'yangi'), setInboxStatus('volunteers', id, 'rad', 'Ma’lumot tasdiqlanmadi', 'yangi')])
      expect(r.filter((x) => x.ok)).toHaveLength(1)
      const v = await ol('volunteers', id)
      expect(!!v.cert_no && !v.cert_revoked_at).toBe(v.status === 'qabul')
      await q(sql`DELETE FROM "volunteers" WHERE "id" = ${id}`)
    }
  })
  it('eskirgan sahifadan bosilgan qaror yangi guvohnomani bekor qilmaydi', async () => {
    const id = await vol({ status: 'qabul', no: 'QRS-V-1' })
    const r = await setInboxStatus('volunteers', id, 'rad', 'Ma’lumot tasdiqlanmadi', 'yangi')
    expect(r.ok).toBe(false)
    expect(r.message).toContain('boshqa xodim')
    expect((await ol('volunteers', id)).cert_revoked_at).toBeNull()
  })
  it('bitta odamda ikkita amaldagi volontyor guvohnomasi bo‘lmaydi', async () => {
    const eski = await vol({ status: 'qabul', no: 'QRS-V-2', bekor: true })
    await vol({ status: 'qabul', no: 'QRS-V-3' })
    const yangi = await vol()
    expect((await setInboxStatus('volunteers', yangi, 'qabul')).message).toContain('QRS-V-3')
    expect((await ol('volunteers', yangi)).status).toBe('yangi')
    expect((await volBekor(eski, false)).message).toContain('QRS-V-3')
  })
  it('bekor qilingan va muddati o‘tgan guvohnoma qayta qabulda bir yilga beriladi', async () => {
    surat = await yangiSurat(2)
    const id = await vol({ status: 'rad', no: 'QRS-V-4', bekor: true, gacha: kun(-3) })
    expect((await setInboxStatus('volunteers', id, 'qabul')).ok).toBe(true)
    const v = await ol('volunteers', id)
    expect(v).toMatchObject({ cert_no: 'QRS-V-4', cert_revoked_at: null })
    expect(String(v.cert_valid_until) > kun(300)).toBe(true)
  })
  it('yutuq: tasdiq va rad bir vaqtda bosilsa, faqat bittasi o‘tadi', async () => {
    const id = Number((await q(sql`INSERT INTO "achievements" ("status", "name", "kind", "title", "year", "link", "chat_id") VALUES ('yangi', 'Q', (enum_range(NULL::"enum_achievements_kind"))[1], 'Sinov yutug‘i', 2026, 'https://a.uz', ${c1}) RETURNING "id"`))[0].id)
    const r = await Promise.all([setInboxStatus('achievements', id, 'qabul', '', 'yangi'), yutuqRad(id, 'boshqa', 'Dalil yetarli emas')])
    expect(r.filter((x) => x.ok)).toHaveLength(1)
  })
  it('surat: a’zo yangisini qo‘ygan bo‘lsa, yangi surat olib tashlanmaydi', async () => {
    const [eski, yangi] = [await yangiSurat(3), await yangiSurat(4)]
    const id = await azo({ no: 'QRS-A-1', photo: yangi })
    expect((await suratRad(eski, 'fon')).ok).toBe(false)
    expect(Number((await ol('memberships', id)).photo_id)).toBe(yangi)
    expect((await suratRad(yangi, 'fon')).ok).toBe(true)
    expect((await ol('memberships', id)).photo_id).toBeNull()
  })
  it('surat: volontyordan ham olinadi, xato bo‘lsa faqat o‘z guvohnomasiga qaytadi', async () => {
    surat = await yangiSurat(5)
    const v = await vol({ status: 'qabul', no: 'QRS-V-5' })
    const a = await azo({ no: 'QRS-A-5', photo: surat })
    expect((await suratRad(surat, 'yoq-sabab')).ok).toBe(false)
    // rasmiy kiyim a’zo va volontyorga majburiy emas
    expect((await suratRad(surat, 'kiyim')).ok).toBe(false)
    expect((await suratRad(surat, 'begona')).ok).toBe(true)
    expect((await ol('volunteers', v)).photo_id).toBeNull()
    expect((await ol('memberships', a)).photo_id).toBeNull()
    const begona = await vol({ status: 'qabul', no: 'QRS-V-6', chat: c2 })
    await q(sql`UPDATE "volunteers" SET "photo_id" = NULL WHERE "id" = ${begona}`)
    expect((await suratQaytar('volontyor', begona, surat)).ok).toBe(false)
    expect((await suratQaytar('volontyor', v, surat)).ok).toBe(true)
    expect(Number((await ol('volunteers', v)).photo_id)).toBe(surat)
    expect((await suratQaytar('volontyor', v, surat)).ok).toBe(false)
  })
  it('surat: operator koordinator suratini tasdiqlay ham, olib tashlay ham olmaydi; qaytarilgan surat faqat o‘zi oqlanadi', async () => {
    const { cheklovXatosi } = await import('@/lib/guvohnoma/surat-cheklov')
    const s = await yangiSurat(20)
    const r = await rahbar({ no: 'QRS-R-20', status: 'qabul' })
    await q(sql`UPDATE "officers" SET "photo_id" = ${s} WHERE "id" = ${r}`)
    rol.v = 'operator'
    try {
      expect((await suratlarKorildi([{ surat: s }])).ok).toBe(false)
      expect((await suratRad(s, 'fon')).ok).toBe(false)
    } finally {
      rol.v = 'admin'
    }
    expect((await q(sql`SELECT "korildi" FROM "membership_photos" WHERE "id" = ${s}`))[0].korildi).toBeNull()
    // avval birinchi, keyin ikkinchi surat olindi; ikkinchisi qaytarilsa, birinchisi baribir qabul qilinmaydi
    const iz = (n: number) => Buffer.alloc(24 * 32, n).toString('base64')
    const [b1, b2] = [await yangiSurat(21), await yangiSurat(22)]
    await q(sql`UPDATE "membership_photos" SET "iz" = ${iz(0)} WHERE "id" = ${b1}`)
    await q(sql`UPDATE "membership_photos" SET "iz" = ${iz(255)} WHERE "id" = ${b2}`)
    const a = await azo({ no: 'QRS-A-21', photo: b1 })
    await suratRad(b1, 'fon')
    await q(sql`UPDATE "memberships" SET "photo_id" = ${b2} WHERE "id" = ${a}`)
    await suratRad(b2, 'fon')
    expect((await suratQaytar('azo', a, b2)).ok).toBe(true)
    expect(await cheklovXatosi(c1, iz(255))).toBeNull()
    expect(await cheklovXatosi(c1, iz(0))).not.toBeNull()
  })
  it('suratlar navbati: bir marta ko‘riladi, yangisi yana tushadi', async () => {
    const { suratNavbati } = await import('@/lib/boshqaruv/suratlar')
    const [s1, s2] = [await yangiSurat(7), await yangiSurat(8)]
    const [a, b] = [await azo({ no: 'QRS-A-7', photo: s1 }), await azo({ no: 'QRS-A-8', photo: s2, chat: c2 })]
    await q(sql`UPDATE "membership_photos" SET "korildi" = now() WHERE "korildi" IS NULL AND "id" NOT IN (${s1}, ${s2})`)
    expect((await suratNavbati('azo')).map((x) => x.id)).toEqual([a, b])
    expect((await suratlarKorildi([{ surat: s1 }, { surat: s2, sabab: 'sifat' }])).message).toBe('1 tasi mos, 1 tasi olib tashlandi.')
    expect(Number((await ol('memberships', a)).photo_id)).toBe(s1)
    expect((await ol('memberships', b)).photo_id).toBeNull()
    expect(await suratNavbati('azo')).toEqual([])
    const s3 = await yangiSurat(9)
    await q(sql`UPDATE "memberships" SET "photo_id" = ${s3} WHERE "id" = ${b}`)
    expect((await suratNavbati('azo')).map((x) => x.surat)).toEqual([s3])
  })
})

describe('bosqich va yutuqlar saqlanadi', () => {
  it('bosqich to‘g‘ridan to‘g‘ri berilsa, shu bosqichgacha ochiq ariza yopiladi, yuqorisi qoladi', async () => {
    const id = await azo({ no: 'QRS-A-2' })
    const ariza = async (l: string) => Number((await q(sql`INSERT INTO "level_requests" ("status", "member_id", "name", "place", "from", "level", "text", "open_key") VALUES ('yangi', ${id}, 'Q', ${J}, 'azo', ${l}::"enum_level_requests_level", 'x', ${`qs${l}${id}`}) RETURNING "id"`))[0].id)
    const [past, yuqori] = [await ariza('faol'), await ariza('peshqadam')]
    expect((await setMemberLevel(id, 'faol')).message).toContain('ochiq arizasi yopildi')
    expect(await ol('level_requests', past)).toMatchObject({ status: 'qabul', open_key: null })
    expect((await ol('level_requests', yuqori)).status).toBe('yangi')
  })
  it('“qayta olsin” deb bekor qilinganda bosqich o‘tadi, butunlay bekor qilinganda o‘tmaydi', async () => {
    const p = await db()
    const a = { lastName: 'Qarorov', firstName: 'Sinov', tgChat: c1 }
    const id = await azo({ no: 'QRS-A-3', level: 'tashabbuskor', bekor: true, qayta: true })
    expect((await yangiGuvohnoma(p, '2003-03-03', a)).level).toBe('tashabbuskor')
    expect((await yangiGuvohnoma(p, '2003-03-03', { ...a, firstName: 'Tuzatilgan' })).level).toBe('tashabbuskor')
    expect((await yangiGuvohnoma(p, '2003-03-04', a)).level).toBe('tashabbuskor')
    for (const x of [{ ...a, firstName: 'Ukasi' }, { ...a, lastName: 'Begonov' }]) expect((await yangiGuvohnoma(p, '2005-05-05', x)).level).toBe('azo')
    expect((await yangiGuvohnoma(p, '1999-01-01', { ...a, lastName: 'Begonov', firstName: 'Boshqa' })).level).toBe('azo')
    await q(sql`UPDATE "memberships" SET "cert_reissue" = false WHERE "id" = ${id}`)
    expect((await yangiGuvohnoma(p, '2003-03-03', a)).level).toBe('azo')
  })
  it('yangi Telegram hisobiga yutuqlar ham o‘tadi', async () => {
    await q(sql`INSERT INTO "achievements" ("status", "name", "kind", "title", "year", "chat_id") VALUES ('qabul', 'Q', (enum_range(NULL::"enum_achievements_kind"))[1], 'Y', 2026, ${c1})`)
    await tadbirlariniKochir(c1, c2)
    expect(await q(sql`SELECT 1 FROM "achievements" WHERE "chat_id" = ${c2}`)).toHaveLength(1)
  })
})

describe('guvohnoma muddati', () => {
  const kim = { id: 1, name: 'Sinov xodimi' }
  const sana = kun(-5)
  const tasdiq = (id: number, muddat = vakolatOxiri(sana), unit = '') => tasdiqlaYadro(kim, () => undefined, id, sana, muddat, unit)
  it('yetakchi: tugayotgan guvohnoma yangisiga almashadi, bekor qilish shart emas', async () => {
    const eski = await rahbar({ no: 'QRS-Y-1', status: 'qabul', gacha: kun(20) })
    const id = await rahbar({})
    expect((await tasdiq(id, kun(10))).message).toContain('Yangi saylov sanasini')
    expect((await ol('officers', id)).status).toBe('yangi')
    const r = await tasdiq(id)
    expect(r.message).toContain('Avvalgisi yopildi: QRS-Y-1')
    expect((await ol('officers', eski)).cert_revoked_at).not.toBeNull()
    expect(await ol('officers', id)).toMatchObject({ status: 'qabul', cert_revoked_at: null })
  })
  it('muddati uzoq guvohnomasi bor odamga ikkinchisi berilmaydi', async () => {
    await rahbar({ no: 'QRS-Y-2', status: 'qabul', gacha: kun(200) })
    expect((await tasdiq(await rahbar({}))).ok).toBe(false)
  })
  it('koordinator: yetakchi yangi muddatga arizani tasdiqlay oladi, Kengash avvalgisini almashtiradi', async () => {
    const eski = await rahbar({ post: 'yonalish', no: 'QRS-K-1', status: 'qabul', gacha: kun(15) })
    const id = await rahbar({ post: 'yonalish', status: 'tavsiya' })
    expect((await arizaTasdiqla({ name: 'Y', place: J } as never, id, () => undefined)).ok).toBe(true)
    expect((await tasdiq(id, undefined, 'Ekologiya')).ok).toBe(true)
    expect((await ol('officers', eski)).cert_revoked_at).not.toBeNull()
  })
  it('material tayyorlash huquqi faqat shu OTT ichida yangi guvohnomaga o‘tadi', async () => {
    for (const boshqa of [false, true]) {
      const eski = await rahbar({ post: 'yonalish', no: `QRS-K-${boshqa}`, status: 'qabul', gacha: kun(15) })
      await q(sql`UPDATE "officers" SET "muallif" = true, "place" = ${boshqa ? `${J} 2` : J} WHERE "id" = ${eski}`)
      const id = await rahbar({ post: 'yonalish', review: 'ha' })
      expect((await tasdiq(id, undefined, 'Ekologiya')).ok).toBe(true)
      expect(!!(await ol('officers', id)).muallif).toBe(!boshqa)
      await q(sql`DELETE FROM "officers" WHERE "id" IN (${eski}, ${id})`)
    }
  })
  it('eslatma 30 va 7 kun qolganda bir martadan boradi, arizasi ko‘rilayotganga bormaydi', async () => {
    const o = await rahbar({ no: 'QRS-Y-3', status: 'qabul', gacha: kun(25) })
    await vol({ status: 'qabul', no: 'QRS-V-5', gacha: kun(3), chat: c2 })
    const meniki = () => ketgan.filter((t) => t.includes(nuqtali(kun(25))) || t.includes(nuqtali(kun(3))) || t.includes(nuqtali(kun(5))))
    expect(await muddatEslat(3)).toBe(0)
    await muddatEslat(10)
    await muddatEslat(10)
    expect(meniki()).toHaveLength(2)
    await q(sql`UPDATE "officers" SET "cert_valid_until" = ${kun(5)} WHERE "id" = ${o}`)
    await muddatEslat(10)
    expect(meniki()).toHaveLength(3)
    await q(sql`UPDATE "officers" SET "cert_valid_until" = ${kun(6)} WHERE "id" = ${o}`)
    await rahbar({})
    const n = ketgan.length
    await muddatEslat(10)
    expect(ketgan.slice(n).filter((t) => t.includes(nuqtali(kun(6))))).toHaveLength(0)
  })
  it('eslatma ruscha ham bor', () => {
    for (const post of ['yetakchi', 'yonalish', 'volontyor']) for (const hafta of [true, false]) for (const x of muddatMatni(post, '2027-02-28', hafta).split('\n').filter(Boolean)) expect(ruscha(x), x).not.toBeNull()
  })
})

it('kutilmagan to‘xtash izi: faqat yakunlanmagan va eskirgan nusxa sanaladi', () => {
  const p = mkdtempSync(path.join(tmpdir(), 'iz-'))
  const yoz = (n: string, o: object) => writeFileSync(path.join(p, `${n}.json`), JSON.stringify({ boshi: '2027-01-01T00:00:00Z', yurak: new Date(Date.now() - 600_000).toISOString(), tugadi: false, xotira: 300, ishlar: [{ nom: 'rasm: karta', at: '2027-01-01T00:00:00Z' }], oxirgi: [], ...o }))
  yoz('toxtagan', {})
  yoz('yopilgan', { tugadi: true })
  yoz('tirik', { yurak: new Date().toISOString() })
  const l = toxtaganlar(p)
  expect(l).toHaveLength(1)
  expect(l[0]).toContain('rasm: karta')
  expect(toxtaganlar(p)).toHaveLength(0)
  expect(readFileSync(path.join(p, 'toxtashlar.log'), 'utf8')).toContain('300 MB')
})
