import 'server-only'

import { randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Meet, MeetPerson } from '@/payload-types'

import { ballOl, DOST_MAX, type Hissa, ishonch, type Vazifa } from './ball'
import { yangiToken } from './kod'

export const tadbirOl = async (id: number): Promise<Meet | null> => (Number.isSafeInteger(id) && id > 0 && id < 2 ** 31 ? ((await (await db()).findByID({ collection: 'meets', id, depth: 0, overrideAccess: true, disableErrors: true })) ?? null) : null)
export const yangiSir = () => randomBytes(24).toString('base64url')
export const otgan = (t: Pick<Meet, 'end'>) => new Date(t.end).getTime() < Date.now()
/** Davomat boshlanishidan 2 soat oldin ochiladi va tugaganidan keyin 3 soat turadi */
export const davomatVaqti = (t: Pick<Meet, 'start' | 'end'>, vaqt = Date.now()) => vaqt > new Date(t.start).getTime() - 2 * 3600_000 && vaqt < new Date(t.end).getTime() + 3 * 3600_000

export type Kim = { ism: string; joy: string; tel: string }
const amalda = sql`"cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul'`
/** Bazadagi odam: a’zo, koordinator yoki volontyor. Bo‘lmasa — null, ma’lumoti shaklda so‘raladi */
export async function kimligi(chat: number): Promise<Kim | null> {
  const r = await (await drizzle()).execute(sql`SELECT * FROM (
    SELECT 1 AS t, "name", "place", "phone" FROM "memberships" WHERE "tg_chat_id" = ${chat} AND ${amalda}
    UNION ALL SELECT 2, "name", "place", "phone" FROM "officers" WHERE "tg_chat_id" = ${chat} AND ${amalda}
    UNION ALL SELECT 3, "name", "place", "phone" FROM "volunteers" WHERE "tg_chat_id" = ${chat} AND ${amalda}) x ORDER BY t LIMIT 1`)
  const x = r.rows[0]
  return x ? { ism: String(x.name), joy: String(x.place ?? ''), tel: String(x.phone ?? '') } : null
}

/** Shu tadbirga kim taklif qilinadi (chat raqamlari): botni bloklamagan va taklif olishga rozi odamlar */
export async function oluvchilar(t: Pick<Meet, 'id' | 'audience' | 'places'>): Promise<number[]> {
  const joylar = Array.isArray(t.places) ? t.places.filter((x): x is string => typeof x === 'string') : []
  const azo = sql`SELECT "tg_chat_id" AS c FROM "memberships" WHERE "tg_chat_id" IS NOT NULL AND ${amalda} AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})`
  const rahbar = sql`SELECT "tg_chat_id" AS c FROM "officers" WHERE "tg_chat_id" IS NOT NULL AND ${amalda} AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})`
  const royxat = sql.join(joylar.map((x) => sql`${x}`), sql`, `)
  const kim =
    t.audience === 'koordinator' ? rahbar
    : t.audience === 'tashkilot' ? (joylar.length ? sql`${azo} AND "place" IN (${royxat}) UNION ${rahbar} AND "place" IN (${royxat})` : sql`SELECT NULL::integer AS c WHERE false`)
    : t.audience === 'hamma' ? sql`${azo} UNION ${rahbar}`
    : sql`${azo} AND "band" = ${t.audience}`
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT k.c FROM (${kim}) k JOIN "tg_chats" t ON t."id" = k.c WHERE COALESCE(t."blocked", false) = false AND COALESCE(t."tadbir_yoq", false) = false ORDER BY k.c`)
  return r.rows.map((x) => Number(x.c))
}
/** A’zo shu tadbirni kabinetida ko‘radimi */
export async function mosmi(t: Meet, chat: number): Promise<boolean> {
  if (t.audience === 'hamma') return !!(await kimligi(chat)) // guvohnomasi bor har kim; a’zo bo‘lmagan odam faqat do‘stining havolasi bilan yoziladi
  const joylar = Array.isArray(t.places) ? (t.places as string[]) : []
  const r = await (await drizzle()).execute(sql`SELECT
    (SELECT "band"::text FROM "memberships" WHERE "tg_chat_id" = ${chat} AND ${amalda} ORDER BY "id" DESC LIMIT 1) band,
    (SELECT "place" FROM "memberships" WHERE "tg_chat_id" = ${chat} AND ${amalda} ORDER BY "id" DESC LIMIT 1) joy,
    (SELECT "place" FROM "officers" WHERE "tg_chat_id" = ${chat} AND ${amalda} ORDER BY "id" DESC LIMIT 1) rahbar`)
  const x = r.rows[0] ?? {}
  if (t.audience === 'koordinator') return !!x.rahbar
  if (t.audience === 'tashkilot') return joylar.includes(String(x.joy)) || joylar.includes(String(x.rahbar))
  return x.band === t.audience
}

export async function yozuvi(meet: number, chat: number): Promise<MeetPerson | null> {
  return (await (await db()).find({ collection: 'meet-people', where: { key: { equals: `${meet}:${chat}` } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}
export const tokenEgasi = async (token: string): Promise<MeetPerson | null> => (/^[\w-]{16}$/.test(token) ? ((await (await db()).find({ collection: 'meet-people', where: { token: { equals: token } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null) : null)
export const idsi = (x: unknown): number | null => (typeof x === 'number' ? x : x && typeof x === 'object' && 'id' in x ? Number((x as { id: number }).id) : null)

/** Odamning shu tadbirdagi yozuvi; bo‘lmasa ochiladi. Birinchi chaqirgan odam saqlanadi: keyingi havola uni almashtirmaydi */
export async function ochYozuv(meet: number, chat: number, chaqirgan?: number | null): Promise<MeetPerson> {
  const d = await drizzle()
  const kim = chaqirgan && chaqirgan !== chat ? chaqirgan : null
  await d.execute(sql`INSERT INTO "meet_people" ("meet_id", "chat_id", "key", "token", "status", "role", "inviter_id", "updated_at", "created_at")
    VALUES (${meet}, ${chat}, ${`${meet}:${chat}`}, ${yangiToken()}, 'taklif', 'qatnashchi', ${kim}, now(), now()) ON CONFLICT ("key") DO NOTHING`)
  // odam hali javob bermagan bo‘lsa, do‘stining havolasi hisobga olinadi
  if (kim) await d.execute(sql`UPDATE "meet_people" SET "inviter_id" = ${kim}, "updated_at" = now() WHERE "key" = ${`${meet}:${chat}`} AND "inviter_id" IS NULL AND "status" = 'taklif' AND "came_at" IS NULL`)
  return (await yozuvi(meet, chat))!
}

export type Javob = { ok: true; holat: 'boradi' | 'navbat' | 'bormaydi'; p: MeetPerson } | { ok: false; sabab: 'topilmadi' | 'yopiq' | 'malumot' }
/**
 * “Boraman” yoki “Borolmayman”. Joy tugagan bo‘lsa — navbatga yoziladi; kimdir bormasligini aytsa, navbatdagi birinchi odamga joy ochiladi.
 * Ro‘yxatdagi odam qayta bossa, joyi o‘zida qoladi; navbat bo‘lsa, yangi kelgan odam undan oldinga o‘tmaydi.
 * Joylar soni bitta tranzaksiyada tekshiriladi: bir paytda bosganlar chegaradan oshib ketmaydi.
 */
export async function javobBer(t: Meet | null, chat: number, boradi: boolean, kim: Kim | null): Promise<Javob> {
  if (!t || t.status === 'qoralama' || t.status === 'bekor') return { ok: false, sabab: 'topilmadi' }
  // ro‘yxat yopilgandan keyin ham bora olmasligini aytish mumkin: joyi navbatdagiga o‘tadi
  if ((t.status !== 'ochiq' && (boradi || t.status !== 'yopiq')) || otgan(t)) return { ok: false, sabab: 'yopiq' }
  const p = await ochYozuv(t.id, chat)
  if (boradi && !kim && !p.name) return { ok: false, sabab: 'malumot' }
  const d = await drizzle()
  const holat = await d.transaction(async (tx) => {
    await tx.execute(sql`SELECT "id" FROM "meets" WHERE "id" = ${t.id} FOR UPDATE`)
    let h: 'boradi' | 'navbat' | 'bormaydi' = 'bormaydi'
    if (boradi) {
      const x = (await tx.execute(sql`SELECT count(*) FILTER (WHERE "status" = 'boradi' AND "id" <> ${p.id}) band, count(*) FILTER (WHERE "status" = 'navbat' AND "id" <> ${p.id}) kutgan, bool_or("id" = ${p.id} AND "status" = 'boradi') bor FROM "meet_people" WHERE "meet_id" = ${t.id}`)).rows[0]
      h = !x.bor && t.limit && Number(x.band) + Number(x.kutgan) >= t.limit ? 'navbat' : 'boradi'
    }
    await tx.execute(sql`UPDATE "meet_people" SET "status" = ${h}::"enum_meet_people_status", "answered_at" = CASE WHEN "status" = ${h}::"enum_meet_people_status" THEN "answered_at" ELSE now() END,
      "name" = COALESCE(${kim?.ism ?? null}, "name"), "place" = COALESCE(${kim?.joy ?? null}, "place"), "phone" = COALESCE(${kim?.tel ?? null}, "phone"), "updated_at" = now() WHERE "id" = ${p.id}`)
    return h
  })
  return { ok: true, holat, p: (await yozuvi(t.id, chat))! }
}
/** Bo‘shagan joylarga navbatdagilar o‘tadi. Qaytadi: kimga xabar berish kerak */
export async function navbatdan(t: Meet): Promise<number[]> {
  return (await drizzle()).transaction(async (tx) => {
    await tx.execute(sql`SELECT "id" FROM "meets" WHERE "id" = ${t.id} FOR UPDATE`)
    const r = await tx.execute(sql`UPDATE "meet_people" SET "status" = 'boradi', "updated_at" = now() WHERE "id" IN (
      SELECT "id" FROM "meet_people" WHERE "meet_id" = ${t.id} AND "status" = 'navbat' ORDER BY "answered_at", "id"
      LIMIT ${t.limit ? sql`GREATEST(0, ${t.limit} - (SELECT count(*) FROM "meet_people" WHERE "meet_id" = ${t.id} AND "status" = 'boradi'))` : sql`ALL`}) RETURNING "chat_id"`)
    return r.rows.map((x) => Number(x.chat_id)).filter(Boolean)
  })
}

/** Keldi deb belgilaydi. Ikkinchi marta belgilash birinchi vaqtni o‘zgartirmaydi: `yangi` — hozir belgilandi */
export async function keldi(p: Pick<MeetPerson, 'id'>, how: 'qr' | 'zal' | 'qolda', by: string): Promise<{ yangi: boolean }> {
  const r = await (await drizzle()).execute(sql`UPDATE "meet_people" SET "came_at" = now(), "came_how" = ${how}::"enum_meet_people_came_how", "came_by" = ${by}, "status" = 'boradi', "updated_at" = now() WHERE "id" = ${p.id} AND "came_at" IS NULL RETURNING "id"`)
  return { yangi: r.rows.length > 0 }
}

const yilBoshi = () => `${bugunSana().slice(0, 4)}-01-01T00:00:00+05:00`
export type Obro = Hissa & { chat: number; ball: number; chaqirdi: number; keldiDost: number; ishonch: number | null }
/** Obro‘: bitta odam (`chat`) yoki hamma. Yil boshidan yoki butun davr bo‘yicha */
export async function obro(o: { chat?: number; hammasi?: boolean } = {}): Promise<Obro[]> {
  const bosh = o.hammasi ? '2000-01-01' : yilBoshi()
  const biri = (k: 'chat_id' | 'inviter_id') => (o.chat ? sql`AND p.${sql.identifier(k)} = ${o.chat}` : sql`AND p.${sql.identifier(k)} IS NOT NULL`)
  const manba = sql`FROM "meet_people" p JOIN "meets" m ON m."id" = p."meet_id" WHERE m."status" <> 'bekor' AND m."start" >= ${bosh}`
  const r = await (await drizzle()).execute(sql`
    WITH oz AS (SELECT p."chat_id" c, count(*) FILTER (WHERE p."came_at" IS NOT NULL AND p."role" = 'qatnashchi') q, count(*) FILTER (WHERE p."came_at" IS NOT NULL AND p."role" = 'yordamchi') y,
        count(*) FILTER (WHERE p."came_at" IS NOT NULL AND p."role" = 'volontyor') v, count(*) FILTER (WHERE p."came_at" IS NOT NULL AND p."role" = 'tashkilotchi') t,
        count(*) FILTER (WHERE p."status" = 'boradi' AND m."end" < now()) va, count(*) FILTER (WHERE p."status" = 'boradi' AND m."end" < now() AND p."came_at" IS NOT NULL) ke ${manba} ${biri('chat_id')} GROUP BY 1),
      ds AS (SELECT p."inviter_id" c, p."meet_id", count(*) ch, count(p."came_at") ke ${manba} ${biri('inviter_id')} GROUP BY 1, 2),
      d AS (SELECT c, sum(ch) ch, sum(ke) ke, sum(LEAST(ke, ${DOST_MAX})) hisob FROM ds GROUP BY 1)
    SELECT COALESCE(oz.c, d.c) c, COALESCE(q, 0) q, COALESCE(y, 0) y, COALESCE(v, 0) v, COALESCE(t, 0) t, COALESCE(va, 0) va, COALESCE(oz.ke, 0) ke, COALESCE(d.ch, 0) ch, COALESCE(d.ke, 0) dk, COALESCE(hisob, 0) h FROM oz FULL JOIN d ON d.c = oz.c`)
  return r.rows
    .map((x) => {
      const n = (k: string) => Number(x[k])
      const h: Hissa = { qatnashchi: n('q'), yordamchi: n('y'), volontyor: n('v'), tashkilotchi: n('t'), dost: n('h') }
      return { ...h, chat: n('c'), ball: ballOl(h), chaqirdi: n('ch'), keldiDost: n('dk'), ishonch: ishonch(n('va'), n('ke')) }
    })
    .sort((a, b) => b.ball - a.ball || a.chat - b.chat)
}
let reyting: { vaqt: number; l: Obro[] } | null = null
/** Odamning o‘zi uchun: ball, nechanchi o‘rinda, jami nechta odam ball to‘plagan */
export async function ozObro(chat: number) {
  // umumiy ro‘yxat bir daqiqa eslab turiladi, odamning o‘z bali esa har safar yangidan hisoblanadi
  if (!reyting || Date.now() - reyting.vaqt > 60_000) reyting = { vaqt: Date.now(), l: (await obro()).filter((x) => x.ball > 0) }
  const [men] = await obro({ chat })
  const boshqa = reyting.l.filter((x) => x.chat !== chat)
  const bor = !!men && men.ball > 0
  // teng ballda o‘rin ham teng
  return { men: men ?? null, orin: bor ? boshqa.filter((x) => x.ball > men.ball).length + 1 : null, jami: boshqa.length + (bor ? 1 : 0) }
}

export type Qatnashgan = { id: number; title: string; sana: string; vazifa: Vazifa; soat: number }
/** Kelgani tasdiqlangan tadbirlari; volontyor daftarchasiga o‘tgani bu yerda takrorlanmaydi */
export async function qatnashgan(chat: number): Promise<Qatnashgan[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."id", m."title", m."start", p."role"::text AS role, p."hours" FROM "meet_people" p JOIN "meets" m ON m."id" = p."meet_id"
    WHERE p."chat_id" = ${chat} AND p."came_at" IS NOT NULL AND COALESCE(p."hours_added", false) = false AND m."status" <> 'bekor' ORDER BY m."start" DESC LIMIT 200`)
  return r.rows.map((x) => ({ id: Number(x.id), title: String(x.title), sana: bugunSana(new Date(String(x.start))), vazifa: x.role as Vazifa, soat: Number(x.hours ?? 0) }))
}
