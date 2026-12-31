import 'server-only'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { isMavzu, type Mavzu } from '@/lib/mavzu'
import { TABRIK_FAYL } from '@/lib/tabrik/bayramlar'
import { telefonKorinish, qidiruvMatni } from '@/lib/telefon'
import { drizzle } from '@/lib/tgchat/yozish'
import { sql } from '@payloadcms/db-postgres'

import type { Appeal, AppealStep } from '@/payload-types'

import { getPayloadClient, getUser } from './auth'

/** Murojaat va suhbatlar bilan faqat admin va operator ishlaydi */
export async function suhbatXodimi() {
  const u = await getUser()
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}

/**
 * `id` musbat — Telegram suhbati; manfiy — Telegrami yo‘q odamning murojaati (−17 → № 17).
 * `kutmoqda` — odam qachondan beri javob kutmoqda: suhbatdagi savoli yoki ko‘rib chiqilmagan murojaati bo‘yicha.
 */
export type SuhbatQator = { id: number; kim: string; username: string | null; telefon: string | null; oxirgi: string; vaqt: string | null; yangi: number; yopilgan: boolean; bloklangan: boolean; kutmoqda: string | null; /** javob kutayotgan xabari bor (faqat murojaati emas) */ savol: boolean; mavzu: Mavzu; /** ochiq murojaati: eng eski javobsizi, bo‘lmasa oxirgisi */ murojaat: number | null; /** oxirgi so‘z kimniki: odamning o‘zi yoki Kengash; null — faqat botning avtomatik xabari bor */ kimdan: 'odam' | 'kengash' | null }
export type MurojaatTuri = Appeal['type']
/** Lentadagi band: x — Telegram xabari, m — saytdan kelgan murojaat, q — murojaat ijrosidagi qadam */
export type Band = { id: number; vaqt: string; text: string } & (
  | { k: 'x'; dir: 'in' | 'out' | 'tizim'; by: string | null; /** bayram tabriknomasi: avtomatik bo‘lsa ham, alohida ko‘rinadi */ tabrik: boolean; fayl: { tur: string; nom: string } | null }
  | { k: 'm'; tur: MurojaatTuri; holat: Appeal['status']; fayl: { nom: string; url: string } | null }
  | { k: 'q'; murojaat: number; tomon: AppealStep['side']; tur: AppealStep['kind']; kim: string; fayl: string; xato: boolean }
)
export type SuhbatMurojaati = { id: number; tur: MurojaatTuri; holat: Appeal['status']; ijro: Appeal['ijro'] | null; telefon: string; pochta: string }
export type SuhbatToliq = { suhbat: SuhbatQator; lenta: Band[]; murojaatlar: SuhbatMurojaati[] }
export type Saralash = 'kut' | 'ochiq' | 'yopilgan'
export const saralashOqi = (x: unknown): Saralash => (x === 'kut' || x === 'yopilgan' ? x : 'ochiq')
export type Filtr = { q?: string; tur?: Saralash; mavzu?: Mavzu | null }
export type Sonlar = { kut: number; mavzular: Partial<Record<Mavzu, number>> }

/** Ro‘yxat bir martada shuncha suhbat ko‘rsatadi, qolgani “Yana ko‘rsatish” bilan ochiladi */
export const SUHBAT_BIRDAN = 60

/**
 * Murojaat qachon javob kutadi: yangi; yetakchi natijasi keldi yoki muddati o‘tdi; ko‘rib chiqilmoqda, lekin Kengash hali yozmagan.
 * Javob berilib, ochiq qoldirilgani uch kundan keyin navbatga qaytadi: unutilib ketmaydi.
 */
const MUROJAAT_KUTADI = () => sql`(a."status"::text = 'yangi' OR (a."status"::text = 'jarayonda' AND (a."ijro"::text = 'natija' OR (a."ijro"::text = 'yetakchida' AND a."ijro_muddat" < ${bugunSana()})
  OR ((a."ijro" IS NULL OR a."ijro"::text = 'qabul') AND NOT EXISTS (SELECT 1 FROM "appeal_steps" s WHERE s."appeal_id" = a."id" AND s."side"::text = 'kengash' AND s."kind"::text = 'xabar' AND s."created_at" > now() - interval '3 days')))))`

/** Suhbatlar va Telegramsiz murojaatlar bitta ro‘yxatda */
const HAMMASI = () => sql`WITH am AS (
    SELECT a.*, ${MUROJAAT_KUTADI()} AS kutadi, a."status"::text <> 'yopildi' AS ochiq FROM "appeals" a
  ), am_chat AS (
    SELECT "tg_chat_id" AS chat, min("created_at") FILTER (WHERE kutadi) AS kut, COALESCE((array_agg("id" ORDER BY "id") FILTER (WHERE kutadi))[1], max("id") FILTER (WHERE ochiq)) AS raqam,
      bool_or(ochiq AND "type"::text = 'shikoyat') AS sh, bool_or(ochiq AND "type"::text = 'taklif') AS ta, string_agg('№ ' || "id" || ' ' || "name" || ' ' || "message", ' ') AS matn
    FROM am WHERE "tg_chat_id" IS NOT NULL GROUP BY 1
  ), l AS (
    SELECT c."id", c."name" AS kim, c."username", c."phone" AS telefon, c."last_text" AS oxirgi, c."last_at" AS vaqt, COALESCE(c."unread", 0)::int AS yangi, c."closed" IS TRUE AS yopilgan, c."blocked" IS TRUE AS bloklangan,
      LEAST(CASE WHEN c."closed" IS TRUE THEN NULL ELSE c."kut_at" END, m.kut) AS kut, (c."kut_at" IS NOT NULL AND c."closed" IS NOT TRUE) AS savol, m.raqam,
      CASE WHEN c."mavzu_qol" IS TRUE THEN c."mavzu" WHEN m.sh THEN 'shikoyat' WHEN m.ta THEN 'taklif' ELSE COALESCE(c."mavzu", 'boshqa') END AS mavzu,
      concat_ws(' ', c."name", c."username", c."phone", c."last_text", m.matn) AS izla
    FROM "tg_chats" c LEFT JOIN am_chat m ON m.chat = c."id" WHERE c."last_at" IS NOT NULL OR m.chat IS NOT NULL
    UNION ALL
    SELECT -a."id", a."name", NULL, a."phone", a."message", a."created_at", 0, NOT a.ochiq, false, CASE WHEN a.kutadi THEN a."created_at" END, false, CASE WHEN a.ochiq THEN a."id" END,
      CASE a."type"::text WHEN 'ariza' THEN 'azolik' ELSE a."type"::text END, concat_ws(' ', '№ ' || a."id", a."name", a."phone", a."message")
    FROM am a WHERE a."tg_chat_id" IS NULL
  )`

function shart(o: Filtr) {
  const q = qidiruvMatni((o.q ?? '').slice(0, 80))
  const s = q
    ? q.split(/\s+/).map((x) => sql`izla ILIKE ${`%${x.replace(/[\\%]/g, '\\$&')}%`}`)
    : [o.tur === 'kut' ? sql`kut IS NOT NULL` : o.tur === 'yopilgan' ? sql`yopilgan` : sql`NOT yopilgan`]
  if (o.mavzu) s.push(sql`mavzu = ${o.mavzu}`)
  return sql.join(s, sql` AND `)
}

type L = { id: number; kim: string | null; username: string | null; telefon: string | null; oxirgi: string | null; vaqt: string | Date | null; yangi: number; yopilgan: boolean; bloklangan: boolean; kut: string | Date | null; savol: boolean; raqam: number | null; mavzu: string }
const iso = (x: string | Date | null) => (x ? new Date(x).toISOString() : null)
const qator = (c: L): SuhbatQator => ({
  id: Number(c.id),
  kim: c.kim || (c.username ? `@${c.username}` : 'Nomsiz'),
  username: c.username,
  telefon: telefonKorinish(c.telefon) || null,
  oxirgi: (c.oxirgi ?? '').replace(/\s+/g, ' ').slice(0, 160),
  vaqt: iso(c.vaqt),
  yangi: c.yangi,
  yopilgan: c.yopilgan,
  bloklangan: c.bloklangan,
  kutmoqda: iso(c.kut),
  savol: c.savol,
  mavzu: isMavzu(c.mavzu) ? c.mavzu : 'boshqa',
  murojaat: c.raqam === null ? null : Number(c.raqam),
  kimdan: Number(c.id) < 0 ? 'odam' : null,
})

export async function suhbatlar(o: Filtr & { son?: number }): Promise<SuhbatQator[]> {
  const tartib = o.tur === 'kut' && !o.q ? sql`(mavzu = 'shikoyat') DESC, kut` : sql`vaqt DESC NULLS LAST`
  const r = await (await drizzle()).execute(sql`${HAMMASI()} SELECT "id", kim, "username", telefon, oxirgi, vaqt, yangi, yopilgan, bloklangan, kut, savol, raqam, mavzu FROM l WHERE ${shart(o)} ORDER BY ${tartib}, "id" DESC LIMIT ${Math.min(o.son ?? SUHBAT_BIRDAN, 1000)}`)
  return oxirgiSoz((r.rows as L[]).map(qator))
}

/** Ro‘yxatda botning avtomatik matni emas, odamning yoki Kengashning oxirgi so‘zi ko‘rinadi. Javob kutilayotgan bo‘lsa — odamning savoli */
async function oxirgiSoz(l: SuhbatQator[]): Promise<SuhbatQator[]> {
  const ids = l.filter((x) => x.id > 0).map((x) => x.id)
  if (!ids.length) return l
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT ON (x.id) x.* FROM (
      SELECT m."chat_id" AS id, m."dir"::text AS dir, m."text", m."file_name" AS fayl, m."file_kind"::text AS tur, m."created_at" AS vaqt
        FROM "tg_messages" m JOIN "tg_chats" c ON c."id" = m."chat_id" WHERE m."chat_id" IN (SELECT json_array_elements_text(${JSON.stringify(ids)}::json)::int)
          AND (m."dir" = 'in' AND COALESCE(m."text", '') !~ '^/' OR (m."dir" = 'out' AND m."by" IS NOT NULL AND m."by" NOT LIKE 'raqam:%' AND (c."kut_at" IS NULL OR c."closed" IS TRUE)))
      UNION ALL
      SELECT a."tg_chat_id", 'in', a."message", NULL, NULL, a."created_at" FROM "appeals" a WHERE a."tg_chat_id" IN (SELECT json_array_elements_text(${JSON.stringify(ids)}::json)::int)
    ) x ORDER BY x.id, x.vaqt DESC`)
  const m = new Map((r.rows as { id: number; dir: string; text: string | null; fayl: string | null; tur: string | null; vaqt: string | Date }[]).map((x) => [Number(x.id), x]))
  return l.map((x) => {
    const y = m.get(x.id)
    if (!y) return x
    const matn = (y.text || y.fayl || { rasm: 'Rasm', ovoz: 'Ovozli xabar', video: 'Video' }[y.tur ?? ''] || 'Fayl').replace(/\s+/g, ' ').slice(0, 160)
    return { ...x, oxirgi: matn, vaqt: new Date(y.vaqt).toISOString(), kimdan: y.dir === 'in' ? 'odam' : 'kengash' }
  })
}

/** Javob kutayotganlar soni va ochiq varaqdagi mavzular soni */
export async function suhbatSonlari(o: Filtr): Promise<Sonlar> {
  const r = await (await drizzle()).execute(sql`${HAMMASI()} SELECT mavzu, count(*) FILTER (WHERE ${shart({ ...o, mavzu: null })})::int AS n, count(*) FILTER (WHERE kut IS NOT NULL)::int AS kut FROM l GROUP BY 1`)
  const l = r.rows as { mavzu: string; n: number; kut: number }[]
  return { kut: l.reduce((a, x) => a + x.kut, 0), mavzular: Object.fromEntries(l.filter((x) => isMavzu(x.mavzu) && x.n > 0).map((x) => [x.mavzu, x.n])) }
}

/** Yon menyu va “Bugungi ishlar”dagi son: ro‘yxatning “Javobsiz” varag‘i bilan bir xil */
export async function navbatSoni(): Promise<{ n: number; eski: string | null }> {
  const r = (await (await drizzle()).execute(sql`${HAMMASI()} SELECT count(*)::int AS n, min(kut) AS eski FROM l WHERE kut IS NOT NULL`)).rows[0] as { n: number; eski: string | Date | null }
  return { n: r.n, eski: iso(r.eski) }
}

export const suhbatSoni = async (o: Filtr) => ((await (await drizzle()).execute(sql`${HAMMASI()} SELECT count(*)::int AS n FROM l WHERE ${shart(o)}`)).rows[0] as { n: number }).n

const MUROJAAT_BIRDAN = 50
/** Bitta suhbat lentasi: Telegram xabarlari, saytdagi murojaatlari va ularning ijrosi vaqt tartibida */
export async function suhbat(id: number, oqildi: boolean): Promise<SuhbatToliq | null> {
  const payload = await getPayloadClient()
  const d = await drizzle()
  const satr = (await d.execute(sql`${HAMMASI()} SELECT * FROM l WHERE "id" = ${id}`)).rows[0] as L | undefined
  // yozishmasi hali boshlanmagan hisob ham ochiladi (shaxs kartasidan)
  const c = id > 0 ? await payload.findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!satr && !c) return null
  const s = satr ? qator(satr) : qator({ id, kim: c!.name ?? null, username: c!.username ?? null, telefon: c!.phone ?? null, oxirgi: '', vaqt: null, yangi: 0, yopilgan: !!c!.closed, bloklangan: !!c!.blocked, kut: null, savol: false, raqam: null, mavzu: c!.mavzu ?? 'boshqa' })
  const [x, a] = await Promise.all([
    id > 0 ? payload.find({ collection: 'tg-messages', where: { chat: { equals: id } }, sort: '-id', limit: 200, depth: 0, pagination: false, overrideAccess: true }).then((r) => r.docs.reverse()) : [],
    payload.find({ collection: 'appeals', where: id > 0 ? { tgChat: { equals: id } } : { and: [{ id: { equals: -id } }, { tgChat: { exists: false } }] }, sort: '-id', limit: MUROJAAT_BIRDAN, depth: 1, pagination: false, overrideAccess: true }).then((r) => r.docs),
  ])
  if (oqildi && c?.unread) await payload.update({ collection: 'tg-chats', id, data: { unread: 0 }, overrideAccess: true })
  const q = a.length ? (await payload.find({ collection: 'appeal-steps', where: { appeal: { in: a.map((y) => y.id) } }, sort: 'id', limit: 500, depth: 0, pagination: false, overrideAccess: true })).docs : []
  // Kengash javobi suhbatning o‘zida bor: faqat Telegramga yetib bormagani va Telegrami yo‘q odamniki qo‘shiladi
  const qadam = q.filter((y) => !(y.side === 'kengash' && y.kind === 'xabar' && !y.failed && id > 0))
  // lentaga oxirgi 200 xabar sig‘adi: undan eski yopilgan murojaatlar yon ro‘yxatda qoladi
  const boshi = x.length === 200 ? x[0].createdAt : ''
  const ochiqmi = new Set(a.filter((y) => y.status !== 'yopildi').map((y) => y.id))
  const lenta: Band[] = [
    ...x.map((y): Band => ({
      k: 'x',
      id: y.id,
      dir: y.dir,
      text: y.text ?? '',
      vaqt: y.createdAt,
      by: y.by && !y.by.startsWith('raqam:') ? y.by : null,
      tabrik: !!y.fileName?.startsWith(TABRIK_FAYL),
      fayl: y.fileId ? { tur: y.fileKind ?? 'fayl', nom: y.fileName || (y.fileKind === 'rasm' ? 'Rasm' : 'Fayl') } : null,
    })),
    ...a.filter((y) => ochiqmi.has(y.id) || y.createdAt >= boshi).map((y): Band => {
      const f = y.file && typeof y.file === 'object' ? y.file : null
      return { k: 'm', id: y.id, tur: y.type, holat: y.status, text: y.message, vaqt: y.createdAt, fayl: f?.url ? { nom: f.filename ?? 'Fayl', url: f.url } : null }
    }),
    ...qadam.filter((y) => ochiqmi.has(y.appeal as number) || y.createdAt >= boshi).map((y): Band => ({ k: 'q', id: y.id, murojaat: y.appeal as number, tomon: y.side, tur: y.kind, kim: y.by ?? '', text: y.text ?? '', vaqt: y.createdAt, fayl: y.hujjat || y.fileId ? (y.fileName ?? 'Fayl') : '', xato: !!y.failed && id > 0 })),
  ].sort((m, n) => m.vaqt.localeCompare(n.vaqt))
  return { suhbat: s, lenta, murojaatlar: a.map((y) => ({ id: y.id, tur: y.type, holat: y.status, ijro: y.ijro ?? null, telefon: telefonKorinish(y.phone), pochta: y.email ?? '' })) }
}

/** Murojaat havolasi qaysi suhbatda ochiladi */
export async function murojaatSuhbati(id: number): Promise<number | null> {
  const a = await (await getPayloadClient()).findByID({ collection: 'appeals', id, depth: 0, overrideAccess: true, disableErrors: true })
  return a ? (typeof a.tgChat === 'number' ? a.tgChat : -a.id) : null
}
