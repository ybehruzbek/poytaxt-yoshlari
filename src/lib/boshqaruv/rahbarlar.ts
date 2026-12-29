import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { FUQAROLIK, guvohnomaHolati, HOLAT, type Holat } from '@/lib/guvohnoma/daraja'
import { isLavozim, lavozim, LAVOZIMLAR } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { jinsNomi } from '@/lib/shaxs'
import { drizzle } from '@/lib/tgchat/yozish'
import { xlsx } from '@/lib/xlsx'
import type { Officer } from '@/payload-types'

import { getPayloadClient } from './auth'

/** Yetakchi va koordinatorlar bazasi: guvohnoma olganlar va guvohnomaga ega yetakchisi yo‘q OTTlar */
export type RahbarSorov = { guruh?: string; q?: string; lavozim?: string; ott?: string; holat?: string; sahifa?: string }
export const RAHBAR_SAHIFADA = 50
const YAQIN_KUN = 60 // muddati shuncha kun ichida tugaydiganlar oldindan ko‘rsatiladi

export const lavozimTanlovi = LAVOZIMLAR.map((l) => ({ v: l.v as string, t: l.t as string }))
export const rahbarHolati = [...(['haqiqiy', 'muddati', 'bekor'] as Holat[]).map((v) => ({ v: v as string, t: HOLAT[v].t })), { v: 'yaqin', t: 'Muddati tugashiga oz qolgan' }]

const matn = (v: unknown, n = 200) => (typeof v === 'string' ? v.trim().slice(0, n) : '')
const yaqin = () => bugunSana(new Date(Date.now() + YAQIN_KUN * 24 * 3600_000))
const CHAT = { 'tg-chats': { phone: true, username: true } } as const

function shart(s: RahbarSorov): Where {
  const and: Where[] = [{ certNo: { exists: true } }]
  const q = qidiruvMatni(matn(s.q, 100))
  if (q) and.push({ or: ['name', 'phone', 'email', 'place', 'unit', 'certNo', 'tgChat.phone', 'tgChat.username'].map((f) => ({ [f]: { like: q } })) })
  if (isLavozim(s.lavozim)) and.push({ post: { equals: s.lavozim } })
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
  lavozim: lavozim(o.post).t as string,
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
  const [r, amalda, joylar, ottlar] = await Promise.all([
    payload.find({ collection: 'officers', where: shart(s), sort: '-certIssuedAt,-id', page, limit: RAHBAR_SAHIFADA, depth: 1, populate: CHAT, overrideAccess: true }),
    (await drizzle()).execute(sql`SELECT "post"::text AS post, "place" AS place, "cert_valid_until" <= ${yaqin()} AS yaqin FROM "officers"
      WHERE "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul' AND "cert_valid_until" >= ${bugunSana()}`),
    (await drizzle()).execute(sql`SELECT "place" AS t, count(*)::int AS n FROM "officers" WHERE "cert_no" IS NOT NULL GROUP BY "place" ORDER BY t LIMIT 400`),
    kengashOttlari(),
  ])
  const a = amalda.rows as { post: string; place: string; yaqin: boolean }[]
  const son = (p: string) => a.filter((x) => x.post === p).length
  const yetakchili = new Set(a.filter((x) => x.post === 'yetakchi').map((x) => x.place))
  const q = qidiruvMatni(matn(s.q, 100)).toLowerCase()
  const yoq = ottlar.filter((o) => !yetakchili.has(o))
  return {
    qatorlar: r.docs.map(qator),
    sahifa: r.page ?? 1,
    sahifalar: r.totalPages,
    topildi: r.totalDocs,
    joylar: joylar.rows as { t: string; n: number }[],
    yetakchisiz: q ? yoq.filter((o) => o.toLowerCase().includes(q.replace(/_/g, '‘'))) : yoq,
    jami: { yetakchi: son('yetakchi'), fakultet: son('fakultet') + son('fakyonalish'), yonalish: son('yonalish'), hududiy: son('hududiy'), yaqin: a.filter((x) => x.yaqin).length, ott: ottlar.length, yetakchisiz: yoq.length },
  }
}

/** Tanlangan saralash bo‘yicha Excel fayl: faqat administrator yuklaydi (api/rahbarlar) */
export async function rahbarlarExcel(s: RahbarSorov): Promise<{ fayl: Buffer; soni: number }> {
  const payload = await getPayloadClient()
  const r = await payload.find({ collection: 'officers', where: shart(s), sort: 'place,post', limit: 10_000, pagination: false, depth: 1, populate: CHAT, overrideAccess: true })
  const ustun = [
    ['№', 6], ['Familiya, ism, otasining ismi', 38], ['Jinsi', 9], ['Fuqaroligi', 24], ['Faoliyat turi', 24], ['Fakultet, yo‘nalish yoki guruh', 30], ['Oliy ta’lim tashkiloti', 50], ['Kursi', 18], ['Ta’lim yo‘nalishi', 30], ['Telefon', 17], ['Elektron pochta', 28], ['Telegram raqami', 17], ['Telegram username', 22],
    ['Saylangan yoki tayinlangan sana', 18], ['Guvohnoma raqami', 18], ['Berilgan sana', 14], ['Amal qilish muddati', 18], ['Guvohnoma holati', 18],
  ] as const
  const fayl = xlsx(
    'Yetakchilar',
    ustun.map(([t, eni]) => ({ t, eni })),
    r.docs.map((o, i) => {
      const x = qator(o)
      return [String(i + 1), x.ism, jinsNomi(o.gender), FUQAROLIK.find((f) => f.v === o.citizenship)?.t ?? '', x.lavozim, x.birlik, x.ott, o.course ?? '', o.major ?? '', x.telefon, o.email ?? '', telefonKorinish(chat(o)?.phone), x.username, nuqtali(o.appointedAt), x.raqam, nuqtali(o.certIssuedAt), x.muddat, HOLAT[x.holat].t]
    }),
  )
  return { fayl, soni: r.docs.length }
}
