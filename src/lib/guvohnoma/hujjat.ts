import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'

import { type IsmRu, ismRu } from './ism-ru'
import type { Membership, Officer, Volunteer } from '@/payload-types'

/** Guvohnoma egasi: oddiy a’zo, yetakchi/koordinator yoki volontyor */
export type Hujjat = ({ tur: 'azo'; m: Membership } | { tur: 'rahbar'; m: Officer } | { tur: 'volontyor'; m: Volunteer }) & { /** ruscha-inglizcha ko‘rinish */ ru?: { ism: IsmRu | null } }

/** Guvohnomaning ruscha-inglizcha ko‘rinishi: raqami, muddati va QR kodi o‘sha */
export async function ruscha(h: Hujjat): Promise<Hujjat> {
  const c = h.m.tgChat
  const chat = typeof c === 'number' ? await (await getPayload({ config })).findByID({ collection: 'tg-chats', id: c, depth: 0, overrideAccess: true, disableErrors: true }) : c
  return { ...h, ru: { ism: ismRu(h.m, chat?.ismRu) } }
}

async function bitta(where: Where): Promise<Hujjat | null> {
  const payload = await getPayload({ config })
  const o = { where, limit: 1, depth: 0, pagination: false, overrideAccess: true } as const
  const a = (await payload.find({ collection: 'memberships', ...o })).docs[0]
  if (a) return a.certNo ? { tur: 'azo', m: a } : null
  const r = (await payload.find({ collection: 'officers', ...o })).docs[0]
  if (r) return { tur: 'rahbar', m: r }
  const v = (await payload.find({ collection: 'volunteers', ...o })).docs[0]
  return v ? { tur: 'volontyor', m: v } : null
}

/** Shaxsiy sahifa kaliti bo‘yicha. Yetakchi, koordinator va volontyor arizasi tasdiqlanmagan bo‘lishi mumkin (certNo yo‘q). */
export const tokenBoyicha = async (t: string) => (/^[\w-]{32}$/.test(t) ? bitta({ certToken: { equals: t } }) : null)

/** QR koddagi ochiq tekshiruv kodi bo‘yicha: faqat berilgan guvohnoma */
export const kodBoyicha = async (k: string) => {
  const h = /^[A-Z2-9]{12}$/.test(k) ? await bitta({ certCode: { equals: k } }) : null
  return h?.m.certNo ? h : null
}
