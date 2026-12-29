import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { qidiruvMatni } from '@/lib/telefon'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Membership, Officer } from '@/payload-types'

/** Yetakchi ko‘radigan ma’lumot: telefon, pochta, tug‘ilgan sana va guvohnoma kaliti bu yerga OLINMAYDI */
export type Azo = { id: number; ism: string; raqam: string; bosqich: string; daraja: string; sana: string; surat: boolean; yoziladi: boolean }

/** Shu OTTdagi amaldagi guvohnomali a’zolar: hamma so‘rovda bitta qoida */
const shart = (place: string) => sql`m."place" = ${place} AND m."band" = 'talaba' AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})`

const chatId = (m: Officer) => (m.tgChat && typeof m.tgChat === 'object' ? m.tgChat.id : (m.tgChat ?? null))
export { chatId as yetakchiChati }

const BIR = 30
/** Koordinator va koordinatorlikka ariza berganlar ham a’zo: ular oddiy a’zolar orasida emas, alohida ro‘yxatda ko‘rinadi */
export const QISM = { azo: 'A’zolar', koordinator: 'Koordinatorlar', nomzod: 'Koordinatorlikka ariza berganlar' } as const
export type Qism = keyof typeof QISM
export const isQism = (x: unknown): x is Qism => typeof x === 'string' && Object.hasOwn(QISM, x)
const QISM_SQL = (place: string) => sql`(SELECT CASE WHEN bool_or(o."cert_no" IS NOT NULL) THEN 'koordinator' WHEN count(*) > 0 THEN 'nomzod' ELSE 'azo' END
  FROM "officers" o WHERE o."tg_chat_id" = m."tg_chat_id" AND o."place" = ${place} AND o."post"::text IN ('fakultet', 'yonalish', 'fakyonalish')
  AND ((o."cert_no" IS NULL AND o."status" IN ('yangi', 'tavsiya')) OR (o."cert_no" IS NOT NULL AND o."status" = 'qabul' AND o."cert_revoked_at" IS NULL AND (o."cert_valid_until" IS NULL OR o."cert_valid_until" >= ${bugunSana()}))))`
export const TARTIB = { yangi: 'Avval yangilari', ism: 'Ism bo‘yicha' } as const
export async function azolar(place: string, o: { q?: string; bosqich?: string; tartib?: string; bet?: number; qism?: Qism } = {}): Promise<{ l: Azo[]; sonlar: Record<Qism, number>; jami: number; betlar: number; bet: number }> {
  const d = await drizzle()
  const q = (o.q ?? '').trim().slice(0, 80)
  const izla = q ? sql` AND (m."name" ILIKE ${`%${qidiruvMatni(q)}%`} OR m."cert_no" LIKE ${`%${q.replace(/[%_\\]/g, '')}%`})` : sql``
  const daraja = /^(azo|faol|tashabbuskor|peshqadam)$/.test(o.bosqich ?? '') ? sql` AND m."level"::text = ${o.bosqich}` : sql``
  const qism = o.qism ?? 'azo'
  const sonlar: Record<Qism, number> = { azo: 0, koordinator: 0, nomzod: 0 }
  for (const x of (await d.execute(sql`SELECT t.q, count(*) n FROM (SELECT ${QISM_SQL(place)} q FROM "memberships" m WHERE ${shart(place)}${izla}${daraja}) t GROUP BY 1`)).rows) sonlar[x.q as Qism] = Number(x.n)
  const soni = sonlar[qism]
  const betlar = Math.max(1, Math.ceil(soni / BIR))
  const bet = Math.min(betlar, Math.max(1, Math.floor(o.bet ?? 1) || 1))
  const r = await d.execute(sql`SELECT m."id", m."name", m."cert_no", m."level", m."cert_issued_at", m."photo_id", c."id" chat, c."blocked"
    FROM "memberships" m LEFT JOIN "tg_chats" c ON c."id" = m."tg_chat_id" WHERE ${shart(place)}${izla}${daraja} AND ${QISM_SQL(place)} = ${qism}
    ORDER BY ${o.tartib === 'ism' ? sql`m."name"` : sql`m."cert_issued_at" DESC, m."id" DESC`} LIMIT ${BIR} OFFSET ${(bet - 1) * BIR}`)
  return {
    l: r.rows.map((x) => ({ id: Number(x.id), ism: String(x.name), raqam: String(x.cert_no), bosqich: darajaNomi(x.level), daraja: String(x.level ?? 'azo'), sana: nuqtali(String(x.cert_issued_at ?? '')), surat: !!x.photo_id, yoziladi: !!x.chat && !x.blocked })),
    sonlar,
    jami: soni,
    betlar,
    bet,
  }
}

/** Shu yetakchining bitta a’zosi; boshqa OTTniki bo‘lsa — null */
export async function azoTop(place: string, id: number): Promise<Membership | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null
  const r = await (await drizzle()).execute(sql`SELECT m."id" FROM "memberships" m WHERE m."id" = ${id} AND ${shart(place)}`)
  return r.rows.length ? (await db()).findByID({ collection: 'memberships', id, depth: 1, overrideAccess: true, disableErrors: true }) : null
}

/** Telegram hisobi bo‘yicha amaldagi talaba a’zo (botda yozayotgan odam) */
export async function azoByChat(chat: number): Promise<Membership | null> {
  const r = await (await drizzle()).execute(sql`SELECT m."id" FROM "memberships" m WHERE m."tg_chat_id" = ${chat} AND ${shart2()} ORDER BY m."cert_issued_at" DESC LIMIT 1`)
  return r.rows.length ? (await db()).findByID({ collection: 'memberships', id: Number(r.rows[0].id), depth: 1, overrideAccess: true, disableErrors: true }) : null
}
const shart2 = () => sql`m."band" = 'talaba' AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})`

/** E’lon oluvchilar: Telegrami ochiq va e’londan voz kechmagan a’zolar (yetakchining o‘zi hisobga kirmaydi) */
export async function elonOluvchilar(place: string, ozi: number | null): Promise<{ id: number; chatId: string }[]> {
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT c."id", c."chat_id" FROM "memberships" m JOIN "tg_chats" c ON c."id" = m."tg_chat_id"
    WHERE ${shart(place)} AND NOT COALESCE(c."blocked", false) AND NOT COALESCE(c."yt_elon_yoq", false) AND c."id" <> ${ozi ?? 0} ORDER BY c."id"`)
  return r.rows.map((x) => ({ id: Number(x.id), chatId: String(x.chat_id) }))
}

const OYLAR = ['Yan', 'Fev', 'Mar', 'Apr', 'May', 'Iyn', 'Iyl', 'Avg', 'Sen', 'Okt', 'Noy', 'Dek']
/** “Umumiy” bo‘limi: a’zolar soni, shu oyda qo‘shilganlar va oxirgi 6 oydagi o‘sish */
export async function azoStat(place: string) {
  const bugun = bugunSana()
  const oylar = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(Number(bugun.slice(0, 4)), Number(bugun.slice(5, 7)) - 6 + i, 1))
    return { k: d.toISOString().slice(0, 7), t: OYLAR[d.getUTCMonth()] }
  })
  const r = await (await drizzle()).execute(sql`SELECT left(m."cert_issued_at", 7) oy, count(*) n FROM "memberships" m WHERE ${shart(place)} GROUP BY 1`)
  const n = r.rows.map((x) => ({ oy: String(x.oy ?? ''), n: Number(x.n) }))
  const jami = n.reduce((a, x) => a + x.n, 0)
  return { jami, shuOy: n.find((x) => x.oy === bugun.slice(0, 7))?.n ?? 0, osish: oylar.map((o) => ({ t: o.t, n: n.filter((x) => x.oy <= o.k).reduce((a, x) => a + x.n, 0) })) }
}
