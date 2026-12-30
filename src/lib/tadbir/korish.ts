import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { qrHavola } from '@/lib/guvohnoma/chizish'
import { botYoqilgan } from '@/lib/tgchat/api'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Meet, TgChat } from '@/payload-types'

import { davomatVaqti, kimligi, mosmi, otgan, yozuvi } from './baza'
import { shaxsiyKod } from './kod'
import { dostHavolasi, kuni, soati, ulashMatni } from './xabar'

export type TadbirQator = { id: number; title: string; kun: string; soat: string; joy: string; holat: string; keldi: boolean }
const qator = (t: Meet, holat: string, keldi: boolean): TadbirQator => ({ id: t.id, title: t.title, kun: kuni(t.start), soat: soati(t.start), joy: t.place, holat, keldi })

/** A’zoning tadbirlari: oldinda turgani va o‘tgani. Botga taklif kelmagan bo‘lsa ham, o‘ziga mos tadbir shu yerda ko‘rinadi */
export async function tadbirlarim(chat: number): Promise<{ oldinda: TadbirQator[]; otgan: TadbirQator[] }> {
  const p = await db()
  const o = { depth: 0, pagination: false, overrideAccess: true } as const
  const [ochiq, meniki] = await Promise.all([
    p.find({ collection: 'meets', where: { and: [{ status: { equals: 'ochiq' } }, { end: { greater_than: new Date().toISOString() } }] }, sort: 'start', limit: 50, ...o }),
    p.find({ collection: 'meet-people', where: { chat: { equals: chat } }, limit: 200, sort: '-createdAt', ...o, depth: 1 }),
  ])
  const men = new Map(meniki.docs.flatMap((x) => (typeof x.meet === 'object' && x.meet ? [[x.meet.id, { t: x.meet, x }] as const] : [])))
  const oldinda: TadbirQator[] = []
  for (const t of ochiq.docs) if (men.has(t.id) || (await mosmi(t, chat))) oldinda.push(qator(t, men.get(t.id)?.x.status ?? 'taklif', !!men.get(t.id)?.x.cameAt))
  for (const { t, x } of men.values()) if (t.status === 'yopiq' && !otgan(t) && (x.status === 'boradi' || x.status === 'navbat')) oldinda.push(qator(t, x.status, !!x.cameAt))
  return {
    oldinda,
    otgan: [...men.values()].filter(({ t, x }) => t.status !== 'bekor' && t.status !== 'qoralama' && (otgan(t) || t.status === 'yakunlandi') && x.cameAt).sort((a, b) => b.t.start.localeCompare(a.t.start)).map(({ t, x }) => qator(t, x.status, true)),
  }
}

/** Bitta tadbir sahifasi uchun hamma narsa. Ko‘rish huquqi yo‘q bo‘lsa — null */
export async function tadbirSahifa(t: Meet | null, chat: TgChat) {
  if (!t || t.status === 'qoralama') return null
  const p = await yozuvi(t.id, chat.id)
  if (!p && !(await mosmi(t, chat.id))) return null
  const [kim, band, dostlar] = await Promise.all([
    kimligi(chat.id),
    (await db()).count({ collection: 'meet-people', where: { and: [{ meet: { equals: t.id } }, { status: { equals: 'boradi' } }] }, overrideAccess: true }).then((x) => x.totalDocs),
    (await drizzle()).execute(sql`SELECT "name", "status"::text AS status, "came_at" IS NOT NULL AS keldi FROM "meet_people" WHERE "meet_id" = ${t.id} AND "inviter_id" = ${chat.id} ORDER BY "id"`).then((r) => r.rows as { name: string | null; status: string; keldi: boolean }[]),
  ])
  const boradi = p?.status === 'boradi'
  return {
    id: t.id, title: t.title, text: t.text ?? '', kun: kuni(t.start), soat: soati(t.start), tugash: soati(t.end), joy: t.place, xarita: t.map ?? '',
    holat: p?.status ?? 'taklif', keldi: !!p?.cameAt, baho: p?.rating ?? 0, fikr: p?.feedback ?? '',
    ochiq: t.status === 'ochiq' && !otgan(t), rad: ['ochiq', 'yopiq'].includes(t.status) && !otgan(t) && ['boradi', 'navbat'].includes(p?.status ?? ''), bekor: t.status === 'bekor', otgan: otgan(t),
    qolgan: t.limit ? Math.max(0, t.limit - band) : null,
    malumot: !kim && !p?.name, telBor: !!chat.phone,
    qr: boradi && !p?.cameAt && !otgan(t) && t.status !== 'bekor' ? `data:image/svg+xml;base64,${qrHavola(shaxsiyKod(p.token), 480).toString('base64')}` : '',
    // havola faqat o‘zi yozilgandan keyin beriladi: bormaydigan odam chaqirmaydi
    dost: boradi && t.friends && t.status === 'ochiq' && !otgan(t) && botYoqilgan() ? { havola: await dostHavolasi(p), matn: ulashMatni(t) } : null,
    // do‘stining faqat ismi ko‘rinadi, familiyasi va telefoni emas
    dostlar: dostlar.map((x) => ({ ism: (x.name ?? '').split(' ')[1] || 'Do‘stingiz', holat: x.keldi ? 'Keldi' : x.status === 'boradi' ? 'Boradi' : x.status === 'navbat' ? 'Navbatda' : x.status === 'bormaydi' ? 'Borolmaydi' : 'Javob bermagan' })),
    skaner: !!p?.scanner && davomatVaqti(t) && t.status !== 'bekor' && t.status !== 'yakunlandi',
  }
}
export type TadbirMalumoti = NonNullable<Awaited<ReturnType<typeof tadbirSahifa>>>
