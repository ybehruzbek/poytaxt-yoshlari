import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { anketaOl, anketaYoqilgan, odamOl } from '@/lib/anketa/baza'
import { BIR_XIL, HAMMA_MAYDON, type Javoblar, type Maydon, maydonNomi, OTA_YOSHI, QADAMLAR, TOSHKENT } from '@/lib/anketa/maydonlar'
import { tozala, yoshi } from '@/lib/anketa/tekshiruv'
import { type Daraja, darajaNomi, guvohnomaHolati, isDaraja } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { bandNomi, jinsNomi } from '@/lib/shaxs'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { drizzle } from '@/lib/tgchat/yozish'
import { xlsx } from '@/lib/xlsx'

import { getPayloadClient } from './auth'
import { sanaVaqt } from './vaqt'

export const KORILDI = 'Shaxsiy hujjat ko‘rildi'
export const matnli = (m: Maydon, j: Javoblar): string => {
  const v = j[m.k]
  if (v === undefined) return ''
  return Array.isArray(v) ? v.join(', ') : m.tur === 'telefon' ? telefonKorinish(v) : m.tur === 'sana' ? nuqtali(v) : v
}

export type AnketaBolagi = { k: string; t: string; q: { k: string; t: string; v: string; yopiq: boolean }[] }
/** A’zo sahifasi: ochiq javoblar, yopiq maydonlar nomi, tizim hisoblagan faolligi */
export async function anketaSahifasi(id: number) {
  const payload = await getPayloadClient()
  const m = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!m?.certNo) return null
  const a = await anketaOl(id)
  const j = tozala(a?.ochiq)
  const chat = typeof m.tgChat === 'number' ? m.tgChat : null
  const [son, korgan] = await Promise.all([
    (await drizzle()).execute(sql`SELECT (SELECT COALESCE(sum(h."hours"), 0)::float FROM "volunteers_hours" h JOIN "volunteers" v ON v."id" = h."_parent_id" WHERE v."tg_chat_id" = ${chat}) AS soat,
      (SELECT count(*)::int FROM "volunteers_hours" h JOIN "volunteers" v ON v."id" = h."_parent_id" WHERE v."tg_chat_id" = ${chat}) AS vol,
      (SELECT count(*)::int FROM "achievements" WHERE "chat_id" = ${chat} AND "status"::text = 'qabul') AS yutuq`),
    payload.find({ collection: 'xodim-jurnali', where: { and: [{ tur: { equals: 'memberships' } }, { yozuv: { equals: id } }, { amal: { equals: KORILDI } }] }, sort: '-id', limit: 5, depth: 0, pagination: false, overrideAccess: true }),
  ])
  const { qatnashgan } = await import('@/lib/tadbir/baza')
  const s = son.rows[0] as { soat: number; vol: number; yutuq: number }
  const o = odamOl(m)
  return {
    id,
    chat,
    ism: m.name,
    raqam: m.certNo,
    daraja: darajaNomi(m.level),
    joy: m.place,
    yosh: o.birthDate ? yoshi(o.birthDate, o.bugun) : null,
    amalda: guvohnomaHolati(m, o.bugun) === 'haqiqiy',
    surat: m.photo ? `/api/xodim/guvohnoma/azo/${id}/surat.webp` : null,
    toliq: a?.toliqAt ? nuqtali(bugunSana(new Date(a.toliqAt))) : null,
    sorov: a?.sorovAt && !a.toliqAt ? sanaVaqt(a.sorovAt) : null,
    ota: !!a?.otaRozilik,
    voyagaYetmagan: !!o.birthDate && yoshi(o.birthDate, o.bugun) < OTA_YOSHI,
    asosiy: ([['Tug‘ilgan sanasi', nuqtali(m.birthDate)], ['Jinsi', jinsNomi(m.gender)], ['O‘qishi yoki ishi', bandNomi(m.band)], ['Telefoni', telefonKorinish(m.phone)], ['Elektron pochtasi', m.email ?? ''], ['Hududi', m.region ?? '']] as [string, string][]).filter(([, v]) => v),
    bolaklar: a?.toliqAt
      ? QADAMLAR.map((q): AnketaBolagi => ({ k: q.k, t: q.t, q: q.b.flatMap((b) => b.m).filter((x) => (x.maxfiy ? !x.shart || x.shart(j) : j[x.k] !== undefined)).map((x) => ({ k: x.k, t: maydonNomi(x), v: matnli(x, j), yopiq: !!x.maxfiy })) })).filter((q) => q.q.length)
      : [],
    son: { tadbir: s.vol + (chat ? (await qatnashgan(chat)).length : 0), soat: s.soat, yutuq: s.yutuq },
    korgan: korgan.docs.map((d) => ({ id: d.id, t: `${d.kim}, ${sanaVaqt(d.createdAt)}`, sabab: d.izoh ?? '' })),
    yoqilgan: await anketaYoqilgan(),
  }
}
export type AnketaSahifasi = NonNullable<Awaited<ReturnType<typeof anketaSahifasi>>>

/* ---------- iqtidorlar bazasi ---------- */

export type IqtidorSorov = { q?: string; konikma?: string; til?: string; yonalish?: string; tuman?: string; viloyat?: string; ott?: string; safar?: string; bosqich?: string; sahifa?: string }
export const IQTIDOR_KALIT = ['q', 'konikma', 'til', 'yonalish', 'tuman', 'viloyat', 'ott', 'safar', 'bosqich', 'sahifa'] as const
export const IQTIDOR_SAHIFADA = 50
const matn = (v: unknown) => (typeof v === 'string' ? v.trim().slice(0, 120) : '')
/** Toshkentda yashash tumani: doimiy manzili bilan bir xil deganlarda — doimiy tumani */
const TUMAN = sql`CASE WHEN a."ochiq"->>'turar' = ${BIR_XIL} THEN CASE WHEN a."ochiq"->>'viloyat' = ${TOSHKENT} THEN a."ochiq"->>'tuman' END ELSE a."ochiq"->>'toshTuman' END`
/** Til: rus va ingliz tili darajasi bilan, qolgani ro‘yxatdan */
const TILLAR = [
  { v: 'Ingliz tili', k: 'ingliz' },
  { v: 'Rus tili', k: 'rus' },
]
const YETARLI = ['O‘rta', 'Erkin', 'Ona tilim']

const ASOS = sql`FROM "anketalar" a JOIN "memberships" m ON m."id" = a."member_id" LEFT JOIN "tg_chats" c ON c."id" = m."tg_chat_id" WHERE a."toliq_at" IS NOT NULL AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND m."status"::text <> 'rad'`
function shart(s: IqtidorSorov) {
  const l = [ASOS]
  const bor = (k: string, v: string) => sql`AND a."ochiq"->${k} ? ${v}`
  const teng = (k: string, v: string) => sql`AND a."ochiq"->>${k} = ${v}`
  const q = qidiruvMatni(matn(s.q))
  // yozilgan so‘z ism, raqam, o‘qish joyi va anketaning ochiq javoblaridan izlanadi
  for (const x of q.split(/\s+/).filter(Boolean)) l.push(sql`AND concat_ws(' ', m."name", m."cert_no", m."place", c."username", a."ochiq"::text) ILIKE ${`%${x.replace(/[\\%]/g, '\\$&')}%`}`)
  if (matn(s.konikma)) l.push(bor('konikma', matn(s.konikma)))
  if (matn(s.yonalish)) l.push(bor('yonalishlar', matn(s.yonalish)))
  const til = matn(s.til)
  const asosiy = TILLAR.find((t) => t.v === til)
  if (asosiy) l.push(sql`AND a."ochiq"->>${asosiy.k} IN (${sql.join(YETARLI.map((x) => sql`${x}`), sql`, `)})`)
  else if (til) l.push(bor('tillar', til))
  if (matn(s.tuman)) l.push(sql`AND ${TUMAN} = ${matn(s.tuman)}`)
  if (matn(s.viloyat)) l.push(teng('viloyat', matn(s.viloyat)))
  if (matn(s.ott)) l.push(sql`AND m."place" = ${matn(s.ott)}`)
  if (s.safar === 'ha') l.push(sql`AND a."ochiq"->>'safar' <> 'Yo‘q'`)
  if (isDaraja(s.bosqich)) l.push(sql`AND m."level"::text = ${s.bosqich}`)
  return sql.join(l, sql` `)
}

export type Iqtidor = { id: number; chat: number | null; ism: string; bosqich: Daraja; yosh: number | null; joy: string; kurs: string; konikma: string[]; kuchli: string; vaqt: string; tuman: string }
type Q = { id: number; chat: number | null; name: string; level: string; birth_date: string | null; place: string; ochiq: unknown; tuman: string | null }
const qator = (x: Q): Iqtidor => {
  const j = tozala(x.ochiq)
  const s = (k: string) => (typeof j[k] === 'string' ? (j[k] as string) : '')
  return { id: Number(x.id), chat: x.chat === null ? null : Number(x.chat), ism: x.name, bosqich: isDaraja(x.level) ? x.level : 'azo', yosh: x.birth_date ? yoshi(x.birth_date, bugunSana()) : null, joy: x.place, kurs: s('kurs'), konikma: Array.isArray(j.konikma) ? j.konikma : [], kuchli: s('kuchli'), vaqt: [s('soat'), s('kun').toLocaleLowerCase('uz')].filter(Boolean).join(', '), tuman: x.tuman ?? '' }
}
const USTUN = sql`m."id", m."tg_chat_id" AS chat, m."name", m."level"::text AS level, m."birth_date", m."place", a."ochiq", ${TUMAN} AS tuman`

export async function iqtidorlar(s: IqtidorSorov) {
  const d = await drizzle()
  const w = shart(s)
  const jami = Number((await d.execute(sql`SELECT count(*)::int AS n ${w}`)).rows[0].n)
  const sahifalar = Math.max(1, Math.ceil(jami / IQTIDOR_SAHIFADA))
  const sahifa = Math.min(sahifalar, Math.max(1, Number.parseInt(s.sahifa ?? '1', 10) || 1))
  const royxat = (k: string) => sql`SELECT x AS v, count(*)::int AS n FROM (SELECT jsonb_array_elements_text(a."ochiq"->${k}) AS x ${ASOS} AND jsonb_typeof(a."ochiq"->${k}) = 'array') y WHERE x <> 'Yo‘q' GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 300`
  const bitta = (k: ReturnType<typeof sql>) => sql`SELECT x AS v, count(*)::int AS n FROM (SELECT ${k} AS x ${ASOS}) y WHERE x IS NOT NULL GROUP BY 1 ORDER BY 2 DESC, 1 LIMIT 300`
  const [l, umumiy, konikma, yonalish, tillar, tuman, viloyat, ott] = await Promise.all([
    d.execute(sql`SELECT ${USTUN} ${w} ORDER BY a."toliq_at" DESC, a."id" DESC LIMIT ${IQTIDOR_SAHIFADA} OFFSET ${(sahifa - 1) * IQTIDOR_SAHIFADA}`),
    d.execute(sql`SELECT count(*) FILTER (WHERE a."toliq_at" IS NOT NULL)::int AS toliq, count(*) FILTER (WHERE a."toliq_at" IS NULL)::int AS kutmoqda FROM "anketalar" a`),
    // tanlovlar bazadagi javoblardan yig‘iladi: odam o‘zi yozgan ko‘nikma ham shu yerda chiqadi
    d.execute(royxat('konikma')), d.execute(royxat('yonalishlar')), d.execute(royxat('tillar')), d.execute(bitta(TUMAN)), d.execute(bitta(sql`a."ochiq"->>'viloyat'`)), d.execute(bitta(sql`m."place"`)),
  ])
  const t = (r: { rows: Record<string, unknown>[] }) => (r.rows as { v: string; n: number }[]).map((x) => ({ v: x.v, t: x.v, hint: `${x.n} ta` }))
  return { qatorlar: (l.rows as Q[]).map(qator), jami, sahifa, sahifalar, umumiy: umumiy.rows[0] as { toliq: number; kutmoqda: number }, tanlov: { konikma: t(konikma), yonalish: t(yonalish), til: [...TILLAR.map((x) => ({ v: x.v, t: x.v, hint: 'o‘rta va yuqori' })), ...t(tillar)], tuman: t(tuman), viloyat: t(viloyat), ott: t(ott) }, yoqilgan: await anketaYoqilgan() }
}

/** Saralangan odamlarning Telegram hisoblari: hammasiga xabar yuborish uchun */
export async function iqtidorChatlari(s: IqtidorSorov): Promise<number[]> {
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT m."tg_chat_id" AS id ${shart(s)} AND m."tg_chat_id" IS NOT NULL AND c."blocked" IS NOT TRUE ORDER BY 1 LIMIT 2000`)
  return r.rows.map((x) => Number(x.id))
}

/** Excel: faqat ochiq javoblar. Hujjat, JSHSHIR, millat va yaqinlari bu faylga tushmaydi */
export async function iqtidorExcel(s: IqtidorSorov): Promise<{ fayl: Buffer; soni: number }> {
  const l = (await (await drizzle()).execute(sql`SELECT ${USTUN}, m."phone", c."username", m."cert_no" ${shart(s)} ORDER BY m."name" LIMIT 20000`)).rows as (Q & { phone: string; username: string | null; cert_no: string })[]
  const m = HAMMA_MAYDON.filter((x) => !x.maxfiy)
  const fayl = await xlsx(
    'Iqtidorlar',
    [{ t: '№', eni: 6 }, { t: 'Familiya, ism, otasining ismi', eni: 38 }, { t: 'Yoshi', eni: 8 }, { t: 'Bosqichi', eni: 14 }, { t: 'Guvohnoma raqami', eni: 18 }, { t: 'Telefon', eni: 18 }, { t: 'Telegram', eni: 20 }, { t: 'O‘qish yoki ish joyi', eni: 44 }, ...m.map((x) => ({ t: maydonNomi(x), eni: x.tur === 'uzun' ? 50 : 24 }))],
    (async function* () {
      yield l.map((x, i) => {
        const q = qator(x)
        const j = tozala(x.ochiq)
        return [String(i + 1), x.name, q.yosh === null ? '' : String(q.yosh), darajaNomi(q.bosqich), x.cert_no, telefonKorinish(x.phone), x.username ? `@${x.username}` : '', x.place, ...m.map((y) => matnli(y, j))]
      })
    })(),
  )
  return { fayl, soni: l.length }
}
