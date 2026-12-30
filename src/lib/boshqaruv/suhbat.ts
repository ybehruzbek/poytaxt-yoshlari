import 'server-only'

import { lavozim } from '@/lib/guvohnoma/lavozim'
import { telefonKorinish, qidiruvMatni } from '@/lib/telefon'
import type { Where } from 'payload'

import { getPayloadClient, getUser } from './auth'

/** Telegram suhbatlari bilan faqat admin va operator ishlaydi */
export async function suhbatXodimi() {
  const u = await getUser()
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}

export type SuhbatQator = { id: number; kim: string; username: string | null; telefon: string | null; oxirgi: string; vaqt: string | null; yangi: number; yopilgan: boolean; bloklangan: boolean; kutmoqda: string | null }
export type SuhbatXabar = { id: number; dir: 'in' | 'out' | 'tizim'; text: string; vaqt: string; by: string | null; fayl: { tur: string; nom: string } | null }
export type SuhbatToliq = { suhbat: SuhbatQator; xabarlar: SuhbatXabar[]; boglangan: { t: string; href: string }[] }
/** kut — javob kutayotganlar: eng uzoq kutgani birinchi */
export type Saralash = 'kut' | 'ochiq' | 'yopilgan'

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
})

/** Ro‘yxat bir martada shuncha suhbat ko‘rsatadi, qolgani “Yana ko‘rsatish” bilan ochiladi */
export const SUHBAT_BIRDAN = 60

function suhbatSharti(o: { q?: string; tur?: Saralash }): Where {
  const q = qidiruvMatni((o.q ?? '').slice(0, 80))
  // faqat yozishmasi bor suhbatlar (kod so‘rab, ariza yubormaganlar ko‘rinmaydi)
  const and: Where[] = [{ lastAt: { exists: true } }]
  if (q) and.push({ or: [{ name: { like: q } }, { username: { like: q } }, { phone: { like: q } }, { lastText: { like: q } }] })
  else if (o.tur === 'kut') and.push({ kutAt: { exists: true } }, { closed: { not_equals: true } })
  else and.push(o.tur === 'yopilgan' ? { closed: { equals: true } } : { closed: { not_equals: true } })
  return { and }
}

export async function suhbatlar(o: { q?: string; tur?: Saralash; son?: number }): Promise<SuhbatQator[]> {
  const r = await (await getPayloadClient()).find({ collection: 'tg-chats', where: suhbatSharti(o), sort: o.tur === 'kut' && !o.q ? 'kutAt' : '-lastAt', limit: Math.min(o.son ?? SUHBAT_BIRDAN, 1000), depth: 0, pagination: false, overrideAccess: true })
  return r.docs.map(qator)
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
