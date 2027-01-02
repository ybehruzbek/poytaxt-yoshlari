import 'server-only'

import type { Where } from 'payload'

import { darajaNomi, guvohnomaHolati, HOLAT } from '@/lib/guvohnoma/daraja'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { telefonKorinish } from '@/lib/telefon'
import { toliqNomi, TUZILMA_HOLATI } from '@/lib/tuzilma/tur'

import { getPayloadClient } from './auth'
import { type InboxSlug, inboxHref, kindBySlug } from './inbox-config'
import { sanaVaqt } from './vaqt'

export type ShaxsQator = { kalit: string; tur: string; nom: string; izoh: string; vaqt: string; href: string; belgi: { t: string; tone: string }; /** Telegrami boshqa, faqat telefoni bir xil: boshqa odam bo‘lishi mumkin */ taxminiy: boolean }

const holatBelgisi = (slug: InboxSlug, v: string) => {
  const s = kindBySlug(slug)?.statuses.find((x) => x.v === v)
  return { t: s?.t ?? v, tone: s?.tone ?? 'brown' }
}
const guv = (d: { status?: string | null; certNo?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null }, slug: InboxSlug) => {
  if (!d.certNo) return holatBelgisi(slug, d.status ?? 'yangi')
  const h = guvohnomaHolati(d as never, bugunSana())
  return { t: `Guvohnoma: ${HOLAT[h].t.toLocaleLowerCase('uz')}`, tone: h === 'haqiqiy' ? 'green' : 'pink' }
}

/**
 * Bitta odamning hamma yozuvi: a’zolik, koordinatorlik, volontyorlik, bosqich, murojaat, yutuq va suhbat. Telegram hisobi
 * bo‘yicha yig‘iladi; hisob tasdiqlagan telefon raqami bilan topilgani alohida belgilanadi.
 */
export async function shaxs(chatId: number) {
  const payload = await getPayloadClient()
  const c = await payload.findByID({ collection: 'tg-chats', id: chatId, depth: 0, overrideAccess: true, disableErrors: true })
  if (!c) return null
  const tel = c.phone || ''
  const kim = (tg = 'tgChat'): Where => ({ or: [{ [tg]: { equals: chatId } }, ...(tel ? [{ phone: { equals: tel } }] : [])] })
  const o = { depth: 0, pagination: false, limit: 50, sort: '-createdAt', overrideAccess: true } as const
  const [azo, rahbar, vol, mur, yutuq, xabar, tuzilma] = await Promise.all([
    payload.find({ ...o, collection: 'memberships', where: kim() }),
    payload.find({ ...o, collection: 'officers', where: kim() }),
    payload.find({ ...o, collection: 'volunteers', where: kim() }),
    payload.find({ ...o, collection: 'appeals', where: kim() }),
    payload.find({ ...o, collection: 'achievements', where: { chat: { equals: chatId } } }),
    payload.find({ ...o, collection: 'tg-messages', where: { and: [{ chat: { equals: chatId } }, { dir: { in: ['in', 'out'] } }] }, sort: '-id', limit: 5 }),
    payload.find({ ...o, collection: 'student-orgs', where: { head: { equals: chatId } } }),
  ])
  const oziniki = azo.docs.filter((d) => d.tgChat === chatId)
  const bosqich = oziniki.length ? (await payload.find({ ...o, collection: 'level-requests', where: { member: { in: oziniki.map((d) => d.id) } } })).docs : []
  const q = (slug: InboxSlug, tur: string, d: { id: number; createdAt: string }, nom: string, izoh: string, belgi: { t: string; tone: string }, taxminiy = false): ShaxsQator => ({
    kalit: `${slug}-${d.id}`, tur, nom, izoh, vaqt: sanaVaqt(d.createdAt), href: `${inboxHref(slug)}?holat=all&id=${d.id}`, belgi, taxminiy,
  })
  const boshqa = (x: unknown) => x !== chatId
  const amaldaAzo = oziniki.find((d) => d.certNo && guvohnomaHolati(d, bugunSana()) === 'haqiqiy')
  const asosiy = amaldaAzo ?? rahbar.docs.find((d) => d.tgChat === chatId) ?? oziniki[0] ?? vol.docs.find((d) => d.tgChat === chatId)
  const soat = vol.docs.filter((d) => d.tgChat === chatId).flatMap((d) => d.hours ?? [])
  return {
    id: chatId,
    ism: asosiy?.name || c.name || (c.username ? `@${c.username}` : 'Nomsiz'),
    telefon: telefonKorinish(tel) || '',
    username: c.username ?? '',
    pochta: azo.docs.find((d) => d.tgChat === chatId && d.email)?.email ?? rahbar.docs.find((d) => d.tgChat === chatId)?.email ?? '',
    joy: asosiy?.place ?? '',
    surat: amaldaAzo?.photo ? `/api/xodim/guvohnoma/azo/${amaldaAzo.id}/surat.webp` : null,
    bloklangan: !!c.blocked,
    kutmoqda: !!c.kutAt && !c.closed,
    son: { soat: soat.reduce((n, x) => n + x.hours, 0), tadbir: soat.length, murojaat: mur.docs.filter((d) => d.tgChat === chatId).length, yutuq: yutuq.docs.filter((d) => d.status !== 'rad').length },
    yozuvlar: [
      ...tuzilma.docs.map((d): ShaxsQator => ({ kalit: `student-orgs-${d.id}`, tur: 'Talabalar tuzilmasi', nom: `Tuzilma rahbari${d.certNo ? `, ${d.certNo}` : ''}`, izoh: [toliqNomi(d), d.place].filter(Boolean).join(', '), vaqt: sanaVaqt(d.createdAt), href: `/boshqaruv/tuzilmalar/${d.id}`, belgi: { t: TUZILMA_HOLATI[d.status].t, tone: d.status === 'qabul' ? 'green' : d.status === 'rad' || d.status === 'bekor' ? 'pink' : 'brown' }, taxminiy: false })),
      ...rahbar.docs.map((d) => q('officers', 'Yetakchi va koordinator', d, `${lavozim(d.post).t}${d.certNo ? `, ${d.certNo}` : ''}`, [d.unit, d.place].filter(Boolean).join(', '), guv(d, 'officers'), boshqa(d.tgChat))),
      ...azo.docs.map((d) => q('memberships', 'A’zolik', d, d.certNo ? `${darajaNomi(d.level)}, ${d.certNo}` : 'A’zolik arizasi', `${d.name}, ${d.place}`, guv(d, 'memberships'), boshqa(d.tgChat))),
      ...bosqich.map((d) => q('level-requests', 'Bosqich', d, `${darajaNomi(d.from)} → ${darajaNomi(d.level)}`, d.text.replace(/\s+/g, ' ').slice(0, 120), holatBelgisi('level-requests', d.status ?? 'yangi'))),
      ...vol.docs.map((d) => q('volunteers', 'Volontyorlik', d, d.certNo ? `Volontyor, ${d.certNo}` : 'Volontyorlik arizasi', [d.name, d.certNo ? `muddati ${nuqtali(d.certValidUntil)}` : ''].filter(Boolean).join(', '), guv(d, 'volunteers'), boshqa(d.tgChat))),
      ...mur.docs.map((d) => q('appeals', 'Murojaat', d, `Murojaat № ${d.id}`, d.message.replace(/\s+/g, ' ').slice(0, 120), holatBelgisi('appeals', d.status ?? 'yangi'), boshqa(d.tgChat))),
      ...yutuq.docs.map((d) => q('achievements', 'Yutuq', d, d.title, '', holatBelgisi('achievements', d.status ?? 'yangi'))),
    ],
    xabarlar: xabar.docs.reverse().map((d) => ({ id: d.id, kim: d.dir === 'in' ? 'U' : d.by ? 'Kengash' : 'Bot', matn: (d.text || d.fileName || 'Fayl').replace(/\s+/g, ' ').slice(0, 160), vaqt: sanaVaqt(d.createdAt) })),
  }
}
export type Shaxs = NonNullable<Awaited<ReturnType<typeof shaxs>>>
