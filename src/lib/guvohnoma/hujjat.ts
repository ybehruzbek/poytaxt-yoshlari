import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'

import type { Membership, Officer } from '@/payload-types'

/** Guvohnoma egasi: oddiy a’zo yoki yetakchi/koordinator */
export type Hujjat = { tur: 'azo'; m: Membership } | { tur: 'rahbar'; m: Officer }

async function bitta(where: Where): Promise<Hujjat | null> {
  const payload = await getPayload({ config })
  const o = { where, limit: 1, depth: 0, pagination: false, overrideAccess: true } as const
  const a = (await payload.find({ collection: 'memberships', ...o })).docs[0]
  if (a) return a.certNo ? { tur: 'azo', m: a } : null
  const r = (await payload.find({ collection: 'officers', ...o })).docs[0]
  return r ? { tur: 'rahbar', m: r } : null
}

/** Shaxsiy sahifa kaliti bo‘yicha. Yetakchi va koordinator arizasi tasdiqlanmagan bo‘lishi mumkin (certNo yo‘q). */
export const tokenBoyicha = async (t: string) => (/^[\w-]{32}$/.test(t) ? bitta({ certToken: { equals: t } }) : null)

/** QR koddagi ochiq tekshiruv kodi bo‘yicha: faqat berilgan guvohnoma */
export const kodBoyicha = async (k: string) => {
  const h = /^[A-Z2-9]{12}$/.test(k) ? await bitta({ certCode: { equals: k } }) : null
  return h?.m.certNo ? h : null
}
