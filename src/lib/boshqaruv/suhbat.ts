import 'server-only'

import { lavozim } from '@/lib/guvohnoma/lavozim'
import { telefonKorinish, qidiruvMatni } from '@/lib/telefon'
import { drizzle } from '@/lib/tgchat/yozish'
import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { getPayloadClient, getUser } from './auth'

/** Telegram suhbatlari bilan faqat admin va operator ishlaydi */
export async function suhbatXodimi() {
  const u = await getUser()
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}

export type SuhbatQator = { id: number; kim: string; username: string | null; telefon: string | null; oxirgi: string; vaqt: string | null; yangi: number; yopilgan: boolean; bloklangan: boolean; kutmoqda: string | null; /** oxirgi so‘z kimniki: odamning o‘zi yoki Kengash; null — faqat botning avtomatik xabari bor */ kimdan: 'odam' | 'kengash' | null }
export type SuhbatXabar = { id: number; dir: 'in' | 'out' | 'tizim'; text: string; vaqt: string; by: string | null; fayl: { tur: string; nom: string } | null }
export type SuhbatToliq = { suhbat: SuhbatQator; xabarlar: SuhbatXabar[]; boglangan: { t: string; href: string }[] }
/** yangi — hali ochilmagan xabari bor; kut — xodim javobini kutayotganlar: eng uzoq kutgani birinchi */
export type Saralash = 'yangi' | 'kut' | 'ochiq' | 'yopilgan'
export const saralashOqi = (x: unknown): Saralash => (x === 'yangi' || x === 'kut' || x === 'yopilgan' ? x : 'ochiq')

type C = { id: number; name?: string | null; phone?: string | null; username?: string | null; lastText?: string | null; lastAt?: string | null; unread?: number | null; closed?: boolean | null; blocked?: boolean | null; kutAt?: string | null }
const qator = (c: C): SuhbatQator => ({
  id: c.id,
  kim: c.name || (c.username ? `@${c.username}` : 'Nomsiz'),
  username: c.username ?? null,
  telefon: telefonKorinish(c.phone) || null,
  oxirgi: c.lastText ?? '',
  vaqt: c.lastAt ?? null,
  yangi: c.unread ?? 0,
  yopilgan: !!c.closed,
  bloklangan: !!c.blocked,
  kutmoqda: c.closed ? null : (c.kutAt ?? null),
  kimdan: null,
})

/** Ro‘yxat bir martada shuncha suhbat ko‘rsatadi, qolgani “Yana ko‘rsatish” bilan ochiladi */
export const SUHBAT_BIRDAN = 60

function suhbatSharti(o: { q?: string; tur?: Saralash }): Where {
  const q = qidiruvMatni((o.q ?? '').slice(0, 80))
  // faqat yozishmasi bor suhbatlar (kod so‘rab, ariza yubormaganlar ko‘rinmaydi)
  const and: Where[] = [{ lastAt: { exists: true } }]
  if (q) and.push({ or: [{ name: { like: q } }, { username: { like: q } }, { phone: { like: q } }, { lastText: { like: q } }] })
  else if (o.tur === 'yangi') and.push({ unread: { greater_than: 0 } }, { closed: { not_equals: true } })
  else if (o.tur === 'kut') and.push({ kutAt: { exists: true } }, { closed: { not_equals: true } })
  else and.push(o.tur === 'yopilgan' ? { closed: { equals: true } } : { closed: { not_equals: true } })
  return { and }
}

export async function suhbatlar(o: { q?: string; tur?: Saralash; son?: number }): Promise<SuhbatQator[]> {
  const r = await (await getPayloadClient()).find({ collection: 'tg-chats', where: suhbatSharti(o), sort: o.tur === 'kut' && !o.q ? 'kutAt' : '-lastAt', limit: Math.min(o.son ?? SUHBAT_BIRDAN, 1000), depth: 0, pagination: false, overrideAccess: true })
  return oxirgiSoz(r.docs.map(qator))
}

/** Ro‘yxatda botning avtomatik matni emas, odamning yoki Kengashning oxirgi so‘zi ko‘rinadi. Javob kutilayotgan bo‘lsa — odamning savoli */
async function oxirgiSoz(l: SuhbatQator[]): Promise<SuhbatQator[]> {
  if (!l.length) return l
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT ON (m."chat_id") m."chat_id" AS id, m."dir"::text AS dir, m."text", m."file_name" AS fayl, m."file_kind"::text AS tur, m."created_at" AS vaqt
    FROM "tg_messages" m JOIN "tg_chats" c ON c."id" = m."chat_id" WHERE m."chat_id" IN (SELECT json_array_elements_text(${JSON.stringify(l.map((x) => x.id))}::json)::int)
      AND (m."dir" = 'in' AND COALESCE(m."text", '') !~ '^/' OR (m."dir" = 'out' AND m."by" IS NOT NULL AND m."by" NOT LIKE 'raqam:%' AND (c."kut_at" IS NULL OR c."closed" IS TRUE)))
    ORDER BY m."chat_id", m."id" DESC`)
  const m = new Map((r.rows as { id: number; dir: string; text: string | null; fayl: string | null; tur: string | null; vaqt: string | Date }[]).map((x) => [Number(x.id), x]))
  return l.map((x) => {
    const y = m.get(x.id)
    if (!y) return x
    const matn = (y.text || y.fayl || { rasm: 'Rasm', ovoz: 'Ovozli xabar', video: 'Video' }[y.tur ?? ''] || 'Fayl').replace(/\s+/g, ' ').slice(0, 160)
    return { ...x, oxirgi: matn, vaqt: new Date(y.vaqt).toISOString(), kimdan: y.dir === 'in' ? 'odam' : 'kengash' }
  })
}

/** Varaqlardagi sonlar */
export async function suhbatSonlari(): Promise<{ yangi: number; kut: number }> {
  const [yangi, kut] = await Promise.all([suhbatSoni({ tur: 'yangi' }), suhbatSoni({ tur: 'kut' })])
  return { yangi, kut }
}

export const suhbatSoni = async (o: { q?: string; tur?: Saralash }) => (await (await getPayloadClient()).count({ collection: 'tg-chats', where: suhbatSharti(o), overrideAccess: true })).totalDocs

export async function suhbat(id: number, oqildi: boolean): Promise<SuhbatToliq | null> {
  const payload = await getPayloadClient()
  const c = await payload.findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!c) return null
  const [x, a, m, o, v] = await Promise.all([
    payload.find({ collection: 'tg-messages', where: { chat: { equals: id } }, sort: '-id', limit: 200, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'appeals', where: { tgChat: { equals: id } }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'memberships', where: { tgChat: { equals: id } }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'officers', where: { tgChat: { equals: id } }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'volunteers', where: { tgChat: { equals: id } }, sort: '-createdAt', limit: 5, depth: 0, pagination: false, overrideAccess: true }),
  ])
  if (oqildi && c.unread) await payload.update({ collection: 'tg-chats', id, data: { unread: 0 }, overrideAccess: true })
  return {
    suhbat: qator(c),
    xabarlar: x.docs.reverse().map((d) => ({
      id: d.id,
      dir: d.dir,
      text: d.text ?? '',
      vaqt: d.createdAt,
      by: d.by ?? null,
      fayl: d.fileId ? { tur: d.fileKind ?? 'fayl', nom: d.fileName || (d.fileKind === 'rasm' ? 'Rasm' : 'Fayl') } : null,
    })),
    boglangan: [
      ...a.docs.map((d) => ({ t: `Murojaat № ${d.id}`, href: `/boshqaruv/kiruvchi/murojaatlar?holat=all&id=${d.id}` })),
      ...m.docs.map((d) => ({ t: `A’zolik ${d.certNo ?? `№ ${d.id}`}`, href: `/boshqaruv/kiruvchi/azolik?holat=all&id=${d.id}` })),
      ...v.docs.map((d) => ({ t: `Volontyorlik № ${d.id}`, href: `/boshqaruv/kiruvchi/volontyorlik?holat=all&id=${d.id}` })),
      ...o.docs.map((d) => ({ t: `${lavozim(d.post).t}${d.certNo ? ` ${d.certNo}` : ''}`, href: `/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${d.id}` })),
    ],
  }
}
