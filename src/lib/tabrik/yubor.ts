import 'server-only'

import { createHash } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { sanaVaqt } from '@/lib/boshqaruv/vaqt'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { getSocials } from '@/lib/socials-server'
import { botYoqilgan, sekin, tg, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { qidiruvMatni } from '@/lib/telefon'
import { storiBelgisi, tarmoqTugmalari } from '@/lib/tgchat/stori'
import { db, drizzle } from '@/lib/tgchat/yozish'

import { hammaBayram } from './baza'
import { type Bayram, type Guruh, type GuruhHolati, GURUHLAR, type Holat, type Kuzatuv, NAMUNALAR, ochiqmi, type Odam, TABRIK_FAYL, tayyormi } from './bayramlar'
import { odamdan, tabrikRasmi } from './rasm'

/**
 * Bayram tabriknomasini tarqatish. Belgilar `tg_notices`da turadi (alohida jadval kerak emas), har bir bayramniki alohida:
 *   tabrik:{bayram}:bosh:{guruh} — administrator shu guruhga yuborishni tasdiqlagan;
 *   tabrik:{bayram}:olgan:{chat} — shu odamga urinilgan: hech kimga, u ikki guruhda bo‘lsa ham, ikki marta bormaydi;
 *   tabrik:{bayram}:yetdi:{chat} — Telegram qabul qilgan.
 *   tabrik:{bayram}:xato:{chat} — Telegram qabul qilmadi, `matn`da sababi.
 * “bosh” belgisining vaqti kelajakda bo‘lsa, yuborish o‘sha paytda boshlanadi. Belgi turgan va bayram kunlari tugamagan ekan,
 * keyin guvohnoma olganlarga ham tabrik o‘zi boradi. Server o‘rtada qayta ishga tushsa, qolganidan davom etadi.
 */
const kalit = (b: Bayram, tur: 'bosh' | 'olgan' | 'yetdi' | 'xato' | 'sinov', kim: string | number = '') => `tabrik:${b.v}:${tur}:${kim}`
const BIR_VAQTDA = 3
/**
 * Mazmun izi: matn, rasm va ism joyi. Tasdiqda shu iz yoziladi (`chat` ustuni) va har bir odamdan oldin solishtiriladi: tasdiqdan keyin
 * mazmun o‘zgargan bo‘lsa yoki yuborayotgan jarayon eski nusxani ushlab turgan bo‘lsa, tabrik ketmaydi.
 */
const mazmunIzi = (b: Bayram, g: Guruh) => createHash('sha256').update(JSON.stringify([b.t, b.izoh, b.kimga ?? 'hamma', b.fon?.[g] ?? '', b.joy[g].map((x) => Object.entries(x).sort())])).digest('hex').slice(0, 32)
/** Kod bilan qo‘shilgan bayram paneldan o‘zgarmaydi: uning izsiz (eski) tasdig‘i ham amal qiladi */
const IZI = (b: Bayram, g: Guruh) => (b.id ? sql`"chat" = ${mazmunIzi(b, g)}` : sql`true`)

type Oluvchi = { id: number; chatId: string; guruh: Guruh; odam: Odam }

export const amalda = (t: string) => sql.raw(`${t}."cert_no" IS NOT NULL AND ${t}."cert_revoked_at" IS NULL AND (${t}."cert_valid_until" IS NULL OR ${t}."cert_valid_until" >= '${bugunSana()}')`)
/** Bayram faqat ayollar yoki erkaklar uchun bo‘lsa */
const jins = (b: Bayram, t: string) => (b.kimga === 'ayol' || b.kimga === 'erkak' ? sql.raw(`AND ${t}."gender"::text = '${b.kimga}'`) : sql``)
/** Har bir Telegram hisobi bitta guruhda: avval yetakchi, keyin koordinator, qolgani a’zo */
const ROYXAT = (b: Bayram) => sql`SELECT DISTINCT ON (x.chat) x.chat, x.guruh, x.ism, x.ota, x.fam, x.tashkilot, x.nom, x.raqam, c."chat_id", COALESCE(c."blocked", false) AS blok FROM (
    SELECT o."tg_chat_id" chat, CASE WHEN o."post"::text = 'yetakchi' THEN 'yetakchilar' ELSE 'koordinatorlar' END guruh, o."first_name" ism, o."patronymic" ota, o."last_name" fam, o."place" tashkilot, o."name" nom, o."cert_no" raqam, CASE WHEN o."post"::text = 'yetakchi' THEN 1 ELSE 2 END t, o."id"
      FROM "officers" o WHERE o."status" = 'qabul' AND ${amalda('o')} ${jins(b, 'o')}
    UNION ALL
    SELECT m."tg_chat_id", 'azolar', m."first_name", m."patronymic", m."last_name", m."place", m."name", m."cert_no", 3, m."id" FROM "memberships" m WHERE ${amalda('m')} ${jins(b, 'm')}
  ) x JOIN "tg_chats" c ON c."id" = x.chat ORDER BY x.chat, x.t, x."id" DESC`

async function navbatdagilar(b: Bayram, guruh: Guruh): Promise<Oluvchi[]> {
  const r = await (await drizzle()).execute(sql`SELECT r.* FROM (${ROYXAT(b)}) r WHERE r.guruh = ${guruh} AND NOT r.blok
    AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = ${kalit(b, 'olgan')} || r.chat) ORDER BY r.chat`)
  return r.rows.map((x) => ({ id: Number(x.chat), chatId: String(x.chat_id), guruh, odam: odamdan({ ...x, familiya: x.fam }) }))
}

export const belgila = async (key: string) =>
  (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${key}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)).rows.length > 0
export const ochir = async (key: string) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${key}`))
const ruxsatBor = async (b: Bayram, guruh: Guruh) =>
  tayyormi(b, guruh) &&
  ochiqmi(b, bugunSana()) &&
  (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${kalit(b, 'bosh', guruh)} AND "created_at" <= now() AND ${IZI(b, guruh)}`)).rows.length > 0

/** Har bir oluvchi va uning holati. Urinilganiga 5 daqiqa bo‘lib, hali yetmagan bo‘lsa — “yetmadi” */
const HOLATLI = (b: Bayram) => sql`(SELECT r.*, y."created_at" AS vaqt, x."matn" AS sabab,
    CASE WHEN y."key" IS NOT NULL THEN 'yetdi' WHEN r.blok THEN 'blok' WHEN o."created_at" < now() - interval '5 minutes' OR x."key" IS NOT NULL THEN 'xato' ELSE 'navbat' END AS holat, o."key" IS NOT NULL AS urinilgan, COALESCE(y."created_at", o."created_at") AS songgi
  FROM (${ROYXAT(b)}) r
    LEFT JOIN "tg_notices" o ON o."key" = ${kalit(b, 'olgan')} || r.chat
    LEFT JOIN "tg_notices" y ON y."key" = ${kalit(b, 'yetdi')} || r.chat
    LEFT JOIN "tg_notices" x ON x."key" = ${kalit(b, 'xato')} || r.chat)`

export async function tabrikHolati(b: Bayram): Promise<GuruhHolati[]> {
  const d = await drizzle()
  const [r, k] = await Promise.all([
    d.execute(sql`SELECT h.guruh, h.holat, count(*)::int n FROM ${HOLATLI(b)} h GROUP BY 1, 2`),
    d.execute(sql`SELECT "key", "created_at", "matn", "chat" FROM "tg_notices" WHERE "key" LIKE ${`${kalit(b, 'bosh')}%`}`),
  ])
  const hozir = Date.now()
  return GURUHLAR.map(({ v }) => {
    const n = (h: Holat) => Number(r.rows.find((x) => x.guruh === v && x.holat === h)?.n ?? 0)
    const bosh = k.rows.find((x) => x.key === kalit(b, 'bosh', v) && (!b.id || x.chat === mazmunIzi(b, v)))
    const vaqt = bosh ? new Date(bosh.created_at as string) : null
    const reja = vaqt && vaqt.getTime() > hozir ? vaqt.toISOString() : null
    return {
      v,
      tayyor: tayyormi(b, v),
      jami: n('yetdi') + n('navbat') + n('xato'),
      yetdi: n('yetdi'),
      qoldi: n('navbat'),
      xato: n('xato'),
      blok: n('blok'),
      ketmoqda: !!bosh && !reja && ochiqmi(b, bugunSana()),
      reja,
      kim: String(bosh?.matn ?? ''),
    }
  })
}

export type Qator = { chat: number; ism: string; raqam: string; guruh: Guruh; holat: Holat; vaqt: string | null; sabab: string }
export const ROYXAT_BIR = 30
/** Kimga yetgani ismma-ism: guruh, holat va ism yoki guvohnoma raqami bo‘yicha */
export async function tabrikRoyxati(b: Bayram, f: { guruh?: Guruh; holat?: Holat; q?: string; bet?: number }): Promise<{ l: Qator[]; jami: number; bet: number; betlar: number }> {
  const d = await drizzle()
  const q = (f.q ?? '').trim().slice(0, 80)
  const shart = sql`WHERE true ${f.guruh ? sql`AND h.guruh = ${f.guruh}` : sql``} ${f.holat ? sql`AND h.holat = ${f.holat}` : sql``} ${q ? sql`AND (h.nom ILIKE ${`%${qidiruvMatni(q).replace(/[%_\\]/g, '')}%`} OR h.raqam ILIKE ${`%${q.replace(/[%_\\]/g, '')}%`})` : sql``}`
  const jami = Number((await d.execute(sql`SELECT count(*)::int n FROM ${HOLATLI(b)} h ${shart}`)).rows[0]?.n ?? 0)
  const betlar = Math.max(1, Math.ceil(jami / ROYXAT_BIR))
  const bet = Math.min(betlar, Math.max(1, Math.floor(f.bet ?? 1) || 1))
  const r = await d.execute(sql`SELECT * FROM ${HOLATLI(b)} h ${shart} ORDER BY h.vaqt DESC NULLS FIRST, h.nom LIMIT ${ROYXAT_BIR} OFFSET ${(bet - 1) * ROYXAT_BIR}`)
  return {
    l: r.rows.map((x) => ({ chat: Number(x.chat), ism: String(x.nom), raqam: String(x.raqam), guruh: x.guruh as Guruh, holat: x.holat as Holat, vaqt: x.vaqt ? new Date(x.vaqt as string).toISOString() : null, sabab: String(x.sabab ?? '') })),
    jami,
    bet,
    betlar,
  }
}

/** Yuborishga ruxsat berilgan yoki reja qo‘yilganmi. Shu paytda matn, kun va rasm o‘zgarmaydi: tasdiqlangan narsaning o‘zi boradi */
export async function tasdiqlangan(b: Bayram, guruh?: Guruh): Promise<boolean> {
  const d = await drizzle()
  for (const g of guruh ? [guruh] : GURUHLAR.map((x) => x.v))
    if (ishda.has(`${b.v}:${g}`) || (await d.execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${kalit(b, 'bosh', g)} AND ${IZI(b, g)}`)).rows.length) return true
  return false
}

/**
 * Jonli kuzatuv: panel uni bir necha soniyada so‘rab turadi. Bir nechta xodim ochib tursa ham, bazaga 2 soniyada bir marta murojaat bo‘ladi.
 */
const kesh = new Map<string, { at: number; p: Promise<Kuzatuv> }>()
export function kuzatuv(b: Bayram): Promise<Kuzatuv> {
  const k = kesh.get(b.v)
  if (k && Date.now() - k.at < 2000) return k.p
  const p = kuzatuvOl(b)
  kesh.set(b.v, { at: Date.now(), p })
  p.catch(() => kesh.delete(b.v))
  return p
}
async function kuzatuvOl(b: Bayram): Promise<Kuzatuv> {
  const d = await drizzle()
  const yetdi = sql`"key" LIKE ${`${kalit(b, 'yetdi')}%`}`
  const bugun = sql`(date_trunc('day', now() AT TIME ZONE 'Asia/Tashkent') AT TIME ZONE 'Asia/Tashkent')`
  const [g, t, l, s] = await Promise.all([
    tabrikHolati(b),
    d.execute(sql`SELECT count(*) FILTER (WHERE "created_at" > now() - interval '1 minute')::int daqiqa, count(*) FILTER (WHERE "created_at" > now() - interval '1 hour')::int soat, count(*) FILTER (WHERE "created_at" >= ${bugun})::int bugun FROM "tg_notices" WHERE ${yetdi}`),
    d.execute(sql`SELECT h.chat, h.nom, h.raqam, h.guruh, h.holat, h.songgi FROM ${HOLATLI(b)} h WHERE h.urinilgan ORDER BY h.songgi DESC, h.chat LIMIT 12`),
    d.execute(sql`SELECT to_char("created_at" AT TIME ZONE 'Asia/Tashkent', 'HH24:00') s, count(*)::int n FROM "tg_notices" WHERE ${yetdi} AND "created_at" >= ${bugun} GROUP BY 1 ORDER BY 1 DESC`),
  ])
  const x = t.rows[0]
  const navbat = g.filter((h) => h.ketmoqda).reduce((n, h) => n + h.qoldi, 0)
  const daqiqa = Number(x.daqiqa)
  return {
    vaqt: new Date().toISOString(),
    guruhlar: g.map((h) => ({ ...h, rejaMatni: h.reja ? sanaVaqt(h.reja) : '' })),
    daqiqa,
    soat: Number(x.soat),
    bugun: Number(x.bugun),
    qolgan: navbat && daqiqa ? Math.max(1, Math.ceil(navbat / daqiqa)) : null,
    l: l.rows.map((y) => ({ chat: Number(y.chat), ism: String(y.nom), raqam: String(y.raqam), guruh: y.guruh as Guruh, holat: y.holat as Holat, vaqt: new Date(y.songgi as string).toISOString() })),
    soatlar: s.rows.map((y) => ({ s: String(y.s), n: Number(y.n) })),
  }
}

/** Administrator namunani o‘zida ko‘rgani: “Bayram tayyorlash” bosqichlarida belgilanadi */
export const sinovBelgisi = (b: Bayram) => belgila(kalit(b, 'sinov'))
export const sinalgan = async (b: Bayram) => (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${kalit(b, 'sinov')}`)).rows.length > 0

/** Shu guruh rasmi bilan biror odamga urinilganmi: boshlangan guruhning rasmi va ism joyi o‘zgartirilmaydi */
export async function boshlangan(b: Bayram, guruh?: Guruh): Promise<boolean> {
  return (await (await drizzle()).execute(sql`SELECT 1 FROM ${HOLATLI(b)} h WHERE h.urinilgan ${guruh ? sql`AND h.guruh = ${guruh}` : sql``} LIMIT 1`)).rows.length > 0
}

export type Surat = { message_id?: number; photo?: { file_id?: string; width: number; height: number }[] }
const yubor = async (b: Bayram, chatId: string, guruh: Guruh, odam: Odam, izoh = b.izoh): Promise<Surat> => rasmYubor(chatId, await tabrikRasmi(b, guruh, odam), izoh, `tabrik-${b.v}.jpg`)
/** Tayyor rasm izohi va Kengash sahifalari tugmalari bilan yuboriladi (bayram va tug‘ilgan kun tabrigi uchun bir xil) */
export async function rasmYubor(chatId: string, rasm: Buffer, izoh: string, fayl: string): Promise<Surat> {
  const tugmalar = tarmoqTugmalari(await getSocials())
  const fd = new FormData()
  fd.set('chat_id', chatId)
  fd.set('caption', izoh)
  fd.set('caption_entities', JSON.stringify(storiBelgisi(izoh))) // sahifa nomi begona Telegram hisobiga havola bo‘lib qolmasin
  if (tugmalar.length) fd.set('reply_markup', JSON.stringify({ inline_keyboard: tugmalar.reduce<(typeof tugmalar)[]>((l, t, i) => (i % 2 ? [...l.slice(0, -1), [...l[l.length - 1], t]] : [...l, [t]]), []) }))
  fd.set('photo', new Blob([new Uint8Array(rasm)], { type: 'image/jpeg' }), fayl)
  await sekin()
  return tg<Surat>('sendPhoto', fd, 60_000)
}

/** Sinov: uchala tabriknoma faqat shu Telegram hisobiga boradi va hech qanday belgi qo‘yilmaydi */
export async function tabrikSinovi(b: Bayram, chatId: string): Promise<{ eni: number; boyi: number }> {
  let s: Surat = {}
  for (const g of GURUHLAR.filter((x) => tayyormi(b, x.v))) s = await yubor(b, chatId, g.v, NAMUNALAR[0], `SINOV. ${g.t} uchun tabriknoma. Bu xabar faqat Sizga yuborildi.\n\n${b.izoh}`)
  const o = s.photo?.at(-1)
  return { eni: o?.width ?? 0, boyi: o?.height ?? 0 }
}

const g = globalThis as { __tabrik?: Set<string> }
const ishda = (g.__tabrik ??= new Set())

/**
 * Tabriknoma odamning suhbatida rasmi bilan ko‘rinadi. Suhbatning oxirgi vaqti ataylab o‘zgarmaydi (yoz() ishlatilmaydi):
 * minglab tabrik “Suhbatlar” ro‘yxatida odamlarning savollarini pastga surib yubormasin. Yozilmay qolsa, tabrik qayta yuborilmaydi.
 */
export async function suhbatgaYoz(b: { t: string; izoh: string }, o: { id: number; chatId: string }, s: Surat): Promise<void> {
  try {
    const data = { chat: o.id, dir: 'out' as const, text: b.izoh, fileId: s.photo?.at(-1)?.file_id, fileName: `${TABRIK_FAYL}${b.t}.jpg`, fileKind: 'rasm' as const, key: `${o.chatId}:${s.message_id}` }
    await (await db()).create({ collection: 'tg-messages', data, overrideAccess: true })
  } catch (e) {
    logError('tabrik-suhbat', e)
  }
}

/** Bitta odamga. false — aloqa uzilgan, yuborish vaqtincha to‘xtaydi */
async function bittaga(b: Bayram, o: Oluvchi): Promise<boolean> {
  const olgan = kalit(b, 'olgan', o.id)
  if (!(await belgila(olgan))) return true
  try {
    const s = await yubor(b, o.chatId, o.guruh, o.odam)
    await belgila(kalit(b, 'yetdi', o.id))
    await suhbatgaYoz(b, o, s)
    return true
  } catch (e) {
    if (vaqtincha(e)) {
      await ochir(olgan) // aniq bormagan: keyingi daqiqalarda shu joydan davom etadi
      return false
    }
    // tabrik tufayli guvohnoma bekor qilinmasin: bu yerda faqat xabar bormasligi belgilanadi (blok.ts qoidasi ishlatilmaydi)
    if (e instanceof TgXato && e.kod === 403) await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE "id" = ${o.id}`)
    else {
      logError('tabrik', e)
      await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${kalit(b, 'xato', o.id)}, ${e instanceof TgXato && e.kod ? 'Telegram xabarni qabul qilmadi' : 'Aloqa uzilgan, yetgani noma’lum'}, now(), now()) ON CONFLICT ("key") DO NOTHING`)
    }
    return true
  }
}

export async function tabrikTarqat(b: Bayram, guruh: Guruh): Promise<void> {
  const ish = `${b.v}:${guruh}`
  if (!botYoqilgan() || ishda.has(ish)) return
  ishda.add(ish)
  try {
    const l = await navbatdagilar(b, guruh)
    let i = 0
    let davom = true
    const ishchi = async () => {
      while (davom && i < l.length) {
        const o = l[i++]
        // har bir odamdan oldin: administrator to‘xtatgan yoki muddati o‘tgan bo‘lsa, hech kimga bormaydi
        if (!(await ruxsatBor(b, guruh)) || !(await bittaga(b, o))) davom = false
      }
    }
    await Promise.all(Array.from({ length: BIR_VAQTDA }, ishchi))
  } catch (e) {
    logError('tabrik', e)
  } finally {
    ishda.delete(ish)
  }
}

/** Ruxsat berish: hozir yoki belgilangan vaqtda. `kim` — tasdiqlagan administrator */
export async function tabrikBoshla(b: Bayram, guruh: Guruh, o: { kim?: string; vaqt?: Date } = {}): Promise<void> {
  const v = (o.vaqt ?? new Date()).toISOString()
  await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "chat", "updated_at", "created_at") VALUES (${kalit(b, 'bosh', guruh)}, ${o.kim ?? null}, ${mazmunIzi(b, guruh)}, now(), ${v}::timestamptz)
    ON CONFLICT ("key") DO UPDATE SET "matn" = EXCLUDED."matn", "chat" = EXCLUDED."chat", "created_at" = EXCLUDED."created_at", "updated_at" = now()`)
}
/** Yetmaganlar navbatga qaytariladi (botni bloklaganlar emas). Nechta odam qaytgani */
export async function tabrikQayta(b: Bayram, guruh: Guruh): Promise<number> {
  const d = await drizzle()
  const l = (await d.execute(sql`SELECT h.chat FROM ${HOLATLI(b)} h WHERE h.guruh = ${guruh} AND h.holat = 'xato'`)).rows.map((x) => Number(x.chat))
  if (!l.length) return 0
  const k = l.flatMap((c) => [kalit(b, 'olgan', c), kalit(b, 'xato', c)])
  await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" IN (SELECT json_array_elements_text(${JSON.stringify(k)}::json))`)
  return l.length
}
export const tabrikToxtat = (b: Bayram, guruh: Guruh) => ochir(kalit(b, 'bosh', guruh))

/** Har daqiqada: tasdiqlangan guruhda qolganlar bo‘lsa, yuborish davom etadi */
export function tabrikTaymeri(): void {
  setInterval(() => {
    void (async () => {
      for (const b of await hammaBayram()) for (const { v } of GURUHLAR) if (await ruxsatBor(b, v)) await tabrikTarqat(b, v)
    })().catch((e) => logError('tabrik', e))
  }, 60_000)
}
