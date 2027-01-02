import 'server-only'

import { tugJoyMatni } from '@/lib/tug-joy'
import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { type Daraja, DARAJALAR, darajaNomi, FUQAROLIK, guvohnomaHolati, HOLAT, type Holat, isDaraja } from '@/lib/guvohnoma/daraja'
import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { drizzle } from '@/lib/tgchat/yozish'
import { BAND, bandNomi, isBand, isJins, JINS, jinsNomi } from '@/lib/shaxs'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { xlsx } from '@/lib/xlsx'
import type { Membership } from '@/payload-types'

import { getPayloadClient } from './auth'
import { suratSharti, tartibOl } from './odamlar'

/** A’zolar bazasi: guvohnoma olganlar (sukut) va eski shakldan kelgan guvohnomasiz arizalar */
export type AzoSorov = { guruh?: string; q?: string; ott?: string; bosqich?: string; holat?: string; jins?: string; band?: string; surat?: string; hudud?: string; tartib?: string; sahifa?: string }
export const AZO_SAHIFADA = 50
/** Excel varag‘iga sig‘adigan qatorlar soni 1 048 576 ta */
const EKSPORT_MAX = 1_048_000

const HOLATLAR: Holat[] = ['haqiqiy', 'muddati', 'bekor']
export const holatTanlovi = HOLATLAR.map((v) => ({ v, t: HOLAT[v].t }))
const YOQ = { v: 'yoq', t: 'Ko‘rsatilmagan' }
export const jinsTanlovi = [...JINS.map((x) => ({ v: x.v as string, t: x.t as string })), YOQ]
export const bandTanlovi = [...BAND.map((x) => ({ v: x.v as string, t: x.t as string })), YOQ]
export const bosqichTanlovi = DARAJALAR.map((d) => ({ v: d.v as string, t: d.t }))

const matn = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const CHAT = { 'tg-chats': { phone: true, username: true }, 'membership-photos': {} } as const
const arizami = (s: AzoSorov) => s.guruh === 'arizalar'

function shart(s: AzoSorov): Where {
  const and: Where[] = [{ certNo: { exists: !arizami(s) } }]
  const q = qidiruvMatni(matn(s.q, 100))
  if (q) and.push({ or: ['name', 'phone', 'email', 'place', 'certNo', 'tgChat.phone', 'tgChat.username'].map((f) => ({ [f]: { like: q } })) })
  const ott = matn(s.ott)
  if (ott) and.push({ place: { equals: ott } })
  if (isJins(s.jins) || s.jins === 'yoq') and.push({ gender: isJins(s.jins) ? { equals: s.jins } : { exists: false } })
  if (isBand(s.band) || s.band === 'yoq') and.push({ band: isBand(s.band) ? { equals: s.band } : { exists: false } })
  and.push(...suratSharti(s.surat))
  if (matn(s.hudud)) and.push({ region: { equals: matn(s.hudud) } })
  if (arizami(s)) return { and }
  if (isDaraja(s.bosqich)) and.push({ level: { equals: s.bosqich as Daraja } })
  const bugun = bugunSana()
  const bekorEmas: Where[] = [{ certRevokedAt: { exists: false } }, { status: { not_equals: 'rad' } }]
  if (s.holat === 'bekor') and.push({ or: [{ certRevokedAt: { exists: true } }, { status: { equals: 'rad' } }] })
  if (s.holat === 'muddati') and.push(...bekorEmas, { certValidUntil: { less_than: bugun } })
  if (s.holat === 'haqiqiy') and.push(...bekorEmas, { certValidUntil: { greater_than_equal: bugun } })
  return { and }
}

export type AzoQator = { id: number; ism: string; ott: string; telefon: string; username: string; surat: string | null; bosqich: string; raqam: string; sana: string; holat: Holat | null }
const sana = (iso: string) => nuqtali(bugunSana(new Date(iso)))
const suhbat = (m: Membership) => (m.tgChat && typeof m.tgChat === 'object' ? m.tgChat : null)
const qator = (m: Membership): AzoQator => ({
  id: m.id,
  ism: m.name,
  ott: m.place,
  telefon: telefonKorinish(m.phone),
  username: suhbat(m)?.username ? `@${suhbat(m)!.username}` : '',
  surat: m.photo ? `/api/xodim/guvohnoma/azo/${m.id}/surat.webp` : null,
  bosqich: m.certNo ? darajaNomi(m.level) : '',
  raqam: m.certNo ?? '',
  sana: m.certNo ? nuqtali(m.certIssuedAt) : sana(m.createdAt),
  holat: m.certNo ? guvohnomaHolati(m, bugunSana()) : null,
})

export async function azolar(s: AzoSorov) {
  const payload = await getPayloadClient()
  const page = Math.max(1, Number.parseInt(s.sahifa ?? '1', 10) || 1)
  const bugun = bugunSana()
  const boshlangich: Daraja = 'azo'
  const [ERKAK, AYOL] = JINS.map((x) => x.v)
  const buOy = bugun.slice(0, 7) + '-%'
  const A = amaldagiAzo()
  const db = await drizzle()
  const [r, jami, ottlar, hududlar] = await Promise.all([
    payload.find({ collection: 'memberships', where: shart(s), sort: tartibOl(s.tartib, '-createdAt'), page, limit: AZO_SAHIFADA, depth: 1, populate: CHAT, overrideAccess: true }),
    db.execute(sql`SELECT (count(*) FILTER (WHERE ${A}))::int AS azo, count("cert_no")::int AS berilgan, (count(*) - count("cert_no"))::int AS ariza,
      (count(*) FILTER (WHERE ${A} AND "cert_issued_at" = ${bugun}))::int AS bugun,
      (count(*) FILTER (WHERE ${A} AND "cert_issued_at" LIKE ${buOy}))::int AS oy,
      (count(DISTINCT "place") FILTER (WHERE ${A}))::int AS ott,
      (count(*) FILTER (WHERE ${A} AND "level" IS DISTINCT FROM ${boshlangich}))::int AS yuqori,
      (count(*) FILTER (WHERE ${A} AND "gender"::text = ${ERKAK}))::int AS erkak,
      (count(*) FILTER (WHERE ${A} AND "gender"::text = ${AYOL}))::int AS ayol,
      (count(*) FILTER (WHERE ${A} AND "photo_id" IS NULL))::int AS suratsiz FROM "memberships"`),
    db.execute(arizami(s)
      ? sql`SELECT "place" AS t, count(*)::int AS n FROM "memberships" WHERE "cert_no" IS NULL GROUP BY "place" ORDER BY n DESC, t LIMIT 400`
      : sql`SELECT "place" AS t, count(*)::int AS n FROM "memberships" WHERE "cert_no" IS NOT NULL GROUP BY "place" ORDER BY n DESC, t LIMIT 400`),
    db.execute(sql`SELECT "region" AS t, count(*)::int AS n FROM "memberships" WHERE COALESCE("region", '') <> '' AND ("cert_no" IS NULL) = ${arizami(s)} GROUP BY 1 ORDER BY n DESC, t LIMIT 40`),
  ])
  return {
    qatorlar: r.docs.map(qator),
    sahifa: r.page ?? 1,
    sahifalar: r.totalPages,
    topildi: r.totalDocs,
    jami: jami.rows[0] as { /** amaldagi guvohnoma egalari */ azo: number; /** hamma berilgan guvohnomalar: bekor qilingani va muddati tugagani ham */ berilgan: number; ariza: number; bugun: number; oy: number; ott: number; yuqori: number; erkak: number; ayol: number; suratsiz: number },
    ottlar: ottlar.rows as { t: string; n: number }[],
    hududlar: hududlar.rows as { t: string; n: number }[],
  }
}

/** Tanlangan saralash bo‘yicha Excel fayl. Shaxsiy ma’lumot: faqat administrator yuklaydi (api/azolar) */
export async function azolarExcel(s: AzoSorov): Promise<{ fayl: Buffer; soni: number }> {
  const payload = await getPayloadClient()
  const ustun = [
    ['№', 6], ['Familiya, ism, otasining ismi', 38], ['Tug‘ilgan sana', 14], ['Tug‘ilgan joyi', 34], ['Jinsi', 9], ['Fuqaroligi', 24], ['Telefon', 17], ['Elektron pochta', 28], ['Telegram raqami', 17], ['Telegram username', 22],
    ['O‘qishi yoki ishi', 14], ['Hudud', 24], ['O‘qish yoki ish joyi', 50], ['A’zolik bosqichi', 16], ['Guvohnoma raqami', 18], ['Berilgan sana', 14], ['Amal qilish muddati', 18], ['Guvohnoma holati', 18], ['Ariza sanasi', 14],
  ] as const
  // 1000 tadan o‘qiladi va darhol faylga yoziladi. Keyingi bo‘lak oxirgi yozuvdan davom etadi: shu payt yangi a’zo qo‘shilsa ham hech kim takrorlanmaydi va tushib qolmaydi
  let soni = 0
  async function* oqim() {
    for (let oxirgi = 0; soni < EKSPORT_MAX; ) {
      const r = await payload.find({ collection: 'memberships', where: oxirgi ? { and: [shart(s), { id: { less_than: oxirgi } }] } : shart(s), sort: '-id', limit: 1000, pagination: false, depth: 1, populate: CHAT, overrideAccess: true })
      if (!r.docs.length) return
      yield r.docs.map((m) => {
        const x = qator(m)
        return [String(++soni), m.name, m.birthDate ? nuqtali(m.birthDate) : String(m.birthYear), tugJoyMatni(m), jinsNomi(m.gender), FUQAROLIK.find((f) => f.v === m.citizenship)?.t ?? '', x.telefon, m.email ?? '', telefonKorinish(suhbat(m)?.phone), x.username, bandNomi(m.band), m.region ?? '', m.place, x.bosqich, x.raqam, m.certNo ? x.sana : '', nuqtali(m.certValidUntil), x.holat ? HOLAT[x.holat].t : '', sana(m.createdAt)]
      })
      if (r.docs.length < 1000) return
      oxirgi = r.docs[r.docs.length - 1].id
    }
  }
  const fayl = await xlsx(
    'A’zolar',
    ustun.map(([t, eni]) => ({ t, eni })),
    oqim(),
  )
  return { fayl, soni }
}
