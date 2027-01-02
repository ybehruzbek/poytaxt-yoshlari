import 'server-only'

import { tugJoyMatni } from '@/lib/tug-joy'
import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { FUQAROLIK, guvohnomaHolati, HOLAT, type Holat } from '@/lib/guvohnoma/daraja'
import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { isLavozim, lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { jinsNomi } from '@/lib/shaxs'
import { drizzle } from '@/lib/tgchat/yozish'
import { xlsx } from '@/lib/xlsx'
import type { Officer } from '@/payload-types'

import { getPayloadClient } from './auth'
import { suratSharti, tartibOl } from './odamlar'

/** Yetakchi va koordinatorlar bazasi: guvohnoma olganlar va guvohnomaga ega yetakchisi yo‘q OTTlar */
export type RahbarSorov = { q?: string; /** LAVOZIMLAR dagi tur yoki “koordinator”: yetakchidan boshqa hammasi */ lavozim?: string; tur?: string; yonalish?: string; fakultet?: string; surat?: string; tartib?: string; ott?: string; holat?: string; sahifa?: string }
export const RAHBAR_SAHIFADA = 50
const YAQIN_KUN = 60 // muddati shuncha kun ichida tugaydiganlar oldindan ko‘rsatiladi

export const rahbarHolati = [...(['haqiqiy', 'muddati', 'bekor'] as Holat[]).map((v) => ({ v: v as string, t: HOLAT[v].t })), { v: 'yaqin', t: 'Muddati tugashiga oz qolgan' }]

const matn = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const yaqin = () => bugunSana(new Date(Date.now() + YAQIN_KUN * 24 * 3600_000))
const CHAT = { 'tg-chats': { phone: true, username: true } } as const

function shart(s: RahbarSorov): Where {
  const and: Where[] = [{ certNo: { exists: true } }]
  const q = qidiruvMatni(matn(s.q, 100))
  if (q) and.push({ or: ['name', 'phone', 'email', 'place', 'unit', 'certNo', 'tgChat.phone', 'tgChat.username'].map((f) => ({ [f]: { like: q } })) })
  if (isLavozim(s.lavozim)) and.push({ post: { equals: s.lavozim } })
  else if (s.lavozim === 'koordinator') and.push({ post: { not_equals: 'yetakchi' } })
  if (matn(s.yonalish)) and.push({ direction: { equals: matn(s.yonalish) } })
  if (matn(s.fakultet)) and.push({ faculty: { equals: matn(s.fakultet) } })
  and.push(...suratSharti(s.surat))
  const ott = matn(s.ott)
  if (ott) and.push({ place: { equals: ott } })
  const bugun = bugunSana()
  const amalda: Where[] = [{ certRevokedAt: { exists: false } }, { status: { equals: 'qabul' } }]
  if (s.holat === 'bekor') and.push({ or: [{ certRevokedAt: { exists: true } }, { status: { not_equals: 'qabul' } }] })
  if (s.holat === 'muddati') and.push(...amalda, { certValidUntil: { less_than: bugun } })
  if (s.holat === 'haqiqiy') and.push(...amalda, { certValidUntil: { greater_than_equal: bugun } })
  if (s.holat === 'yaqin') and.push(...amalda, { certValidUntil: { greater_than_equal: bugun } }, { certValidUntil: { less_than_equal: yaqin() } })
  return { and }
}

const chat = (o: Officer) => (o.tgChat && typeof o.tgChat === 'object' ? o.tgChat : null)
const qator = (o: Officer) => ({
  id: o.id,
  ism: o.name,
  post: o.post as string,
  lavozim: lavozim(o.post).t as string,
  yonalish: o.direction ?? '',
  fakultet: o.faculty ?? '',
  birlik: o.unit ?? '',
  ott: o.place,
  telefon: telefonKorinish(o.phone),
  username: chat(o)?.username ? `@${chat(o)!.username}` : '',
  surat: o.photo ? `/api/xodim/guvohnoma/rahbar/${o.id}/surat.webp` : null,
  raqam: o.certNo ?? '',
  muddat: nuqtali(o.certValidUntil),
  holat: guvohnomaHolati(o, bugunSana()),
})

export async function rahbarlar(s: RahbarSorov) {
  const payload = await getPayloadClient()
  const page = Math.max(1, Number.parseInt(s.sahifa ?? '1', 10) || 1)
  const d = await drizzle()
  const TUR = isLavozim(s.lavozim) ? sql`"post"::text = ${s.lavozim}` : sql`"post" <> 'yetakchi'`
  const A = sql`"cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul' AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})`
  const [r, amalda, joylar, ottlar, yonalishlar, fakultetlar, suratsiz, tarkib] = await Promise.all([
    payload.find({ collection: 'officers', where: shart(s), sort: tartibOl(s.tartib, '-certIssuedAt,-id'), page, limit: RAHBAR_SAHIFADA, depth: 1, populate: CHAT, overrideAccess: true }),
    (await drizzle()).execute(sql`SELECT "post"::text AS post, "place" AS place, "cert_valid_until" <= ${yaqin()} AS yaqin FROM "officers"
      WHERE "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul' AND "cert_valid_until" >= ${bugunSana()}`),
    (await drizzle()).execute(sql`SELECT "place" AS t, count(*)::int AS n FROM "officers" WHERE "cert_no" IS NOT NULL AND ${TUR} GROUP BY "place" ORDER BY t LIMIT 400`),
    kengashOttlari(),
    d.execute(sql`SELECT "direction" AS t, count(*)::int AS n FROM "officers" WHERE "cert_no" IS NOT NULL AND ${TUR} AND COALESCE("direction", '') <> '' GROUP BY 1 ORDER BY n DESC, t LIMIT 100`),
    matn(s.ott) ? d.execute(sql`SELECT "faculty" AS t, count(*)::int AS n FROM "officers" WHERE "cert_no" IS NOT NULL AND ${TUR} AND "place" = ${matn(s.ott)} AND COALESCE("faculty", '') <> '' GROUP BY 1 ORDER BY t LIMIT 100`) : { rows: [] },
    d.execute(sql`SELECT count(*)::int AS n FROM "officers" WHERE ${A} AND ${TUR} AND "photo_id" IS NULL`),
    // yetakchilar ro‘yxatida: tashkilotidagi koordinatorlar va a’zolar soni
    s.lavozim === 'yetakchi'
      ? d.execute(sql`SELECT p."place", (SELECT count(*) FROM "officers" WHERE "place" = p."place" AND "post" <> 'yetakchi' AND ${A})::int AS koord, (SELECT count(*) FROM "memberships" WHERE "place" = p."place" AND ${amaldagiAzo()})::int AS azo FROM (SELECT DISTINCT "place" FROM "officers" WHERE "post" = 'yetakchi' AND "cert_no" IS NOT NULL) p`)
      : { rows: [] },
  ])
  const a = amalda.rows as { post: string; place: string; yaqin: boolean }[]
  const son = (p: string) => a.filter((x) => x.post === p).length
  const yetakchili = new Set(a.filter((x) => x.post === 'yetakchi').map((x) => x.place))
  const yoq = ottlar.filter((o) => !yetakchili.has(o))
  return {
    qatorlar: r.docs.map(qator),
    sahifa: r.page ?? 1,
    sahifalar: r.totalPages,
    topildi: r.totalDocs,
    joylar: joylar.rows as { t: string; n: number }[],
    yonalishlar: yonalishlar.rows as { t: string; n: number }[],
    fakultetlar: fakultetlar.rows as { t: string; n: number }[],
    tarkib: new Map((tarkib.rows as { place: string; koord: number; azo: number }[]).map((x) => [x.place, x])),
    jami: { yetakchi: son('yetakchi'), fakultet: son('fakultet') + son('fakyonalish'), yonalish: son('yonalish'), hududiy: son('hududiy'), yaqin: a.filter((x) => x.yaqin && (s.lavozim === 'yetakchi' ? x.post === 'yetakchi' : x.post !== 'yetakchi')).length, suratsiz: Number(suratsiz.rows[0]?.n ?? 0), ott: ottlar.length, yetakchisiz: yoq.length },
  }
}

/** Tanlangan saralash bo‘yicha Excel fayl: faqat administrator yuklaydi (api/rahbarlar) */
export async function rahbarlarExcel(s: RahbarSorov): Promise<{ fayl: Buffer; soni: number }> {
  const payload = await getPayloadClient()
  const r = await payload.find({ collection: 'officers', where: shart(s), sort: 'place,post', limit: 10_000, pagination: false, depth: 1, populate: CHAT, overrideAccess: true })
  const ustun = [
    ['№', 6], ['Familiya, ism, otasining ismi', 38], ['Tug‘ilgan sana', 14], ['Tug‘ilgan joyi', 34], ['Jinsi', 9], ['Fuqaroligi', 24], ['Faoliyat turi', 24], ['Fakultet, yo‘nalish yoki guruh', 30], ['Oliy ta’lim tashkiloti', 50], ['Kursi', 18], ['Ta’lim yo‘nalishi', 30], ['Telefon', 17], ['Elektron pochta', 28], ['Telegram raqami', 17], ['Telegram username', 22],
    ['Saylangan sana', 18], ['Guvohnoma raqami', 18], ['Berilgan sana', 14], ['Amal qilish muddati', 18], ['Guvohnoma holati', 18],
  ] as const
  const fayl = await xlsx(
    'Yetakchilar',
    ustun.map(([t, eni]) => ({ t, eni })),
    r.docs.map((o, i) => {
      const x = qator(o)
      return [String(i + 1), x.ism, nuqtali(o.birthDate), tugJoyMatni(o), jinsNomi(o.gender), FUQAROLIK.find((f) => f.v === o.citizenship)?.t ?? '', x.lavozim, x.birlik, x.ott, o.course ?? '', o.major ?? '', x.telefon, o.email ?? '', telefonKorinish(chat(o)?.phone), x.username, nuqtali(o.appointedAt), x.raqam, nuqtali(o.certIssuedAt), x.muddat, HOLAT[x.holat].t]
    }),
  )
  return { fayl, soni: r.docs.length }
}
