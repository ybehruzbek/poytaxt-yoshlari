import 'server-only'

import { tugJoyMatni } from '@/lib/tug-joy'
import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { guvohnomaHolati, HOLAT, type Holat } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { isVolDaraja, jamiSoat, VOL_DARAJA, volDarajaNomi, yetishmaydi } from '@/lib/guvohnoma/volontyor-daraja'
import { bandNomi, isJins, jinsNomi } from '@/lib/shaxs'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { drizzle } from '@/lib/tgchat/yozish'
import { xlsx } from '@/lib/xlsx'
import type { Volunteer } from '@/payload-types'

import { getPayloadClient } from './auth'
import { suratSharti, tartibOl } from './odamlar'

/** Volontyorlar ro‘yxati: qabul qilinganlar (guvohnoma olgan va ma’lumoti yetishmagani uchun hali olmaganlar). Arizalar navbati — kiruvchi/volontyorlik */
export type VolSorov = { guruh?: string; q?: string; ott?: string; yonalish?: string; bosqich?: string; jins?: string; holat?: string; surat?: string; tartib?: string; sahifa?: string }
export const volBosqichTanlovi = VOL_DARAJA.map((d) => ({ v: d.v as string, t: d.t as string }))
const SAHIFADA = 50
const matn = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const CHAT = { 'tg-chats': { phone: true, username: true }, 'membership-photos': {} } as const
const kutadi = (s: VolSorov) => s.guruh === 'guvohnomasiz'

function shart(s: VolSorov): Where {
  const and: Where[] = [kutadi(s) ? { and: [{ status: { equals: 'qabul' } }, { certNo: { exists: false } }] } : { certNo: { exists: true } }]
  const q = qidiruvMatni(matn(s.q, 100))
  if (q) and.push({ or: ['name', 'phone', 'place', 'certNo', 'team', 'tgChat.phone', 'tgChat.username'].map((f) => ({ [f]: { like: q } })) })
  if (matn(s.ott)) and.push({ place: { equals: matn(s.ott) } })
  if (matn(s.yonalish)) and.push({ or: [{ direction: { equals: matn(s.yonalish) } }, { and: [{ direction: { exists: false } }, { dirs: { contains: matn(s.yonalish) } }] }] })
  if (isJins(s.jins)) and.push({ gender: { equals: s.jins } })
  and.push(...suratSharti(s.surat))
  if (kutadi(s)) return { and }
  if (isVolDaraja(s.bosqich)) and.push({ level: { equals: s.bosqich } })
  const bugun = bugunSana()
  const amalda: Where[] = [{ certRevokedAt: { exists: false } }, { status: { equals: 'qabul' } }]
  if (s.holat === 'bekor') and.push({ or: [{ certRevokedAt: { exists: true } }, { status: { not_equals: 'qabul' } }] })
  if (s.holat === 'muddati') and.push(...amalda, { certValidUntil: { less_than: bugun } })
  if (s.holat === 'haqiqiy') and.push(...amalda, { certValidUntil: { greater_than_equal: bugun } })
  return { and }
}

const chat = (v: Volunteer) => (v.tgChat && typeof v.tgChat === 'object' ? v.tgChat : null)
const qator = (v: Volunteer) => ({
  id: v.id,
  ism: v.name,
  joy: v.place,
  telefon: telefonKorinish(v.phone),
  username: chat(v)?.username ? `@${chat(v)!.username}` : '',
  surat: v.photo ? `/api/xodim/guvohnoma/volontyor/${v.id}/surat.webp` : null,
  yonalish: v.direction || v.dirs.split('; ')[0] || '',
  jamoa: v.team ?? '',
  bosqich: volDarajaNomi(v.level),
  soat: jamiSoat(v.hours),
  raqam: v.certNo ?? '',
  muddat: nuqtali(v.certValidUntil),
  kerak: v.certNo ? '' : yetishmaydi(v).join(', '),
  holat: v.certNo ? guvohnomaHolati(v, bugunSana()) : (null as Holat | null),
})

export async function volontyorlar(s: VolSorov) {
  const payload = await getPayloadClient()
  const d = await drizzle()
  const bugun = bugunSana()
  const A = sql`v."cert_no" IS NOT NULL AND v."cert_revoked_at" IS NULL AND v."status" = 'qabul' AND (v."cert_valid_until" IS NULL OR v."cert_valid_until" >= ${bugun})`
  const [r, jami, joylar, yonalishlar] = await Promise.all([
    payload.find({ collection: 'volunteers', where: shart(s), sort: tartibOl(s.tartib, '-certIssuedAt,-id'), page: Math.max(1, Number.parseInt(s.sahifa ?? '1', 10) || 1), limit: SAHIFADA, depth: 1, populate: CHAT, overrideAccess: true }),
    d.execute(sql`SELECT (count(*) FILTER (WHERE ${A}))::int AS amalda, count(v."cert_no")::int AS berilgan, (count(*) FILTER (WHERE v."status" = 'qabul' AND v."cert_no" IS NULL))::int AS guvohnomasiz,
      (count(*) FILTER (WHERE ${A} AND v."cert_issued_at" LIKE ${`${bugun.slice(0, 7)}-%`}))::int AS oy, (count(*) FILTER (WHERE ${A} AND v."level" IN ('lider', 'bosh')))::int AS rahbar, (count(*) FILTER (WHERE ${A} AND v."photo_id" IS NULL))::int AS suratsiz,
      COALESCE((SELECT sum(h."hours") FROM "volunteers_hours" h JOIN "volunteers" v ON v."id" = h."_parent_id" WHERE ${A}), 0)::float AS soat,
      (SELECT count(DISTINCT h."_parent_id") FROM "volunteers_hours" h JOIN "volunteers" v ON v."id" = h."_parent_id" WHERE ${A})::int AS qatnashgan FROM "volunteers" v`),
    d.execute(sql`SELECT "place" AS t, count(*)::int AS n FROM "volunteers" WHERE ${kutadi(s) ? sql`"status" = 'qabul' AND "cert_no" IS NULL` : sql`"cert_no" IS NOT NULL`} GROUP BY 1 ORDER BY n DESC, t LIMIT 400`),
    d.execute(sql`SELECT COALESCE(NULLIF("direction", ''), split_part("dirs", '; ', 1)) AS t, count(*)::int AS n FROM "volunteers" WHERE ${kutadi(s) ? sql`"status" = 'qabul' AND "cert_no" IS NULL` : sql`"cert_no" IS NOT NULL`} GROUP BY 1 ORDER BY n DESC, t LIMIT 60`),
  ])
  return {
    qatorlar: r.docs.map(qator), sahifa: r.page ?? 1, sahifalar: r.totalPages, topildi: r.totalDocs,
    jami: jami.rows[0] as { amalda: number; berilgan: number; guvohnomasiz: number; oy: number; rahbar: number; suratsiz: number; soat: number; qatnashgan: number },
    joylar: joylar.rows as { t: string; n: number }[],
    yonalishlar: (yonalishlar.rows as { t: string; n: number }[]).filter((x) => x.t),
  }
}

/** Tanlangan saralash bo‘yicha Excel: faqat administrator (api/volontyorlar) */
export async function volontyorlarExcel(s: VolSorov): Promise<{ fayl: Buffer; soni: number }> {
  const r = await (await getPayloadClient()).find({ collection: 'volunteers', where: shart(s), sort: tartibOl(s.tartib, '-certIssuedAt,-id'), limit: 20_000, pagination: false, depth: 1, populate: CHAT, overrideAccess: true })
  const ustun = [['№', 6], ['Familiya, ism, otasining ismi', 38], ['Tug‘ilgan sana', 14], ['Tug‘ilgan joyi', 34], ['Jinsi', 9], ['Telefon', 17], ['Telegram raqami', 17], ['Telegram username', 22], ['O‘qishi yoki ishi', 14], ['Hudud', 24], ['O‘qish yoki ish joyi', 50], ['Asosiy yo‘nalishi', 30], ['Tanlagan yo‘nalishlari', 50], ['Jamoasi', 22], ['Darajasi', 18], ['Tasdiqlangan soatlari', 18], ['Guvohnoma raqami', 18], ['Berilgan sana', 14], ['Amal qilish muddati', 18], ['Guvohnoma holati', 18], ['Yetishmayotgan ma’lumot', 36]] as const
  const fayl = await xlsx('Volontyorlar', ustun.map(([t, eni]) => ({ t, eni })), r.docs.map((v, i) => {
    const x = qator(v)
    return [String(i + 1), x.ism, v.birthDate ? nuqtali(v.birthDate) : String(v.birthYear), tugJoyMatni(v), jinsNomi(v.gender), x.telefon, telefonKorinish(chat(v)?.phone), x.username, bandNomi(v.band), v.region ?? '', x.joy, x.yonalish, v.dirs, x.jamoa, x.bosqich, x.soat, x.raqam, nuqtali(v.certIssuedAt), x.muddat, x.holat ? HOLAT[x.holat].t : '', x.kerak]
  }))
  return { fayl, soni: r.docs.length }
}
