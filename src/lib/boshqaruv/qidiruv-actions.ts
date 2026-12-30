'use server'

import { lavozim } from '@/lib/guvohnoma/lavozim'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'

import { getPayloadClient, getUser } from './auth'
import { str } from './guard'
import { inboxHref } from './inbox-config'

export type Topilma = { t: string; izoh: string; grp: string; href: string }
const SONI = 5

/** Umumiy qidiruv: odam (ism, telefon, username), guvohnoma raqami, murojaat raqami, tashkilot va yangilik. Har kim faqat o‘z roliga ochiq bo‘limlardan topadi */
export async function qidir(qIn: string): Promise<Topilma[]> {
  const u = await getUser()
  const xom = str(qIn, 80).trim()
  if (!u || xom.length < 3) return []
  const q = qidiruvMatni(xom)
  const raqam = Number(/^[№#]?\s*(\d{1,9})$/.exec(xom)?.[1])
  const payload = await getPayloadClient()
  const o = { limit: SONI, sort: '-createdAt', depth: 0, pagination: false, overrideAccess: true } as const
  const like = (f: string[]) => ({ or: f.map((x) => ({ [x]: { like: q } })) })
  const odam = u.role === 'admin' || u.role === 'operator'
  const kontent = u.role === 'admin' || u.role === 'muharrir'
  const bosh = (s: string | null | undefined, n = 80) => (s ?? '').replace(/\s+/g, ' ').slice(0, n)
  try {
    const [rahbar, azo, vol, mur, chat, ott, yang] = await Promise.all([
      odam ? payload.find({ ...o, collection: 'officers', where: like(['name', 'phone', 'certNo', 'tgChat.username']) }) : null,
      odam ? payload.find({ ...o, collection: 'memberships', where: like(['name', 'phone', 'email', 'certNo', 'tgChat.username']) }) : null,
      odam ? payload.find({ ...o, collection: 'volunteers', where: like(['name', 'phone', 'certNo', 'tgChat.username']) }) : null,
      odam ? payload.find({ ...o, collection: 'appeals', where: { or: [...like(['name', 'phone']).or, ...(raqam ? [{ id: { equals: raqam } }] : [])] } }) : null,
      odam ? payload.find({ ...o, collection: 'tg-chats', where: like(['name', 'username', 'phone']), sort: '-lastAt' }) : null,
      odam ? kengashOttlari() : [],
      kontent ? payload.find({ ...o, collection: 'news', where: { title: { like: q } }, sort: '-publishedAt' }) : null,
    ])
    const all = (slug: Parameters<typeof inboxHref>[0], id: number) => `${inboxHref(slug)}?holat=all&id=${id}`
    const sodda = (s: string) => s.toLocaleLowerCase('uz').replace(/['‘’ʻʼ`´]/g, '')
    return [
      ...(rahbar?.docs ?? []).map((d) => ({ t: d.name, izoh: [lavozim(d.post).t, d.place].join(', '), grp: 'Yetakchi va koordinatorlar', href: all('officers', d.id) })),
      ...(azo?.docs ?? []).map((d) => ({ t: d.name, izoh: [d.certNo ?? 'guvohnomasiz', d.place].join(', '), grp: 'A’zolar', href: all('memberships', d.id) })),
      ...(vol?.docs ?? []).map((d) => ({ t: d.name, izoh: d.certNo ?? 'Ariza', grp: 'Volontyorlar', href: all('volunteers', d.id) })),
      ...(mur?.docs ?? []).map((d) => ({ t: `№ ${d.id}, ${d.name}`, izoh: bosh(d.message), grp: 'Murojaatlar', href: all('appeals', d.id) })),
      ...ott.filter((x) => sodda(x).includes(sodda(xom))).slice(0, SONI).map((x) => ({ t: x, izoh: 'Tashkilot kartasi', grp: 'Tashkilotlar', href: `/boshqaruv/tashkilotlar/karta?ott=${encodeURIComponent(x)}` })),
      ...(chat?.docs ?? []).map((d) => ({ t: d.name || `@${d.username}`, izoh: [d.username ? `@${d.username}` : '', telefonKorinish(d.phone)].filter(Boolean).join(', '), grp: 'Shaxs kartasi', href: `/boshqaruv/shaxs/${d.id}` })),
      ...(yang?.docs ?? []).map((d) => ({ t: d.title, izoh: d._status === 'draft' ? 'Qoralama' : 'E’lon qilingan', grp: 'Yangiliklar', href: `/boshqaruv/yangiliklar/${d.id}` })),
    ]
  } catch (e) {
    logError('umumiy-qidiruv', e)
    return []
  }
}
