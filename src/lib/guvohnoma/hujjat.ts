import 'server-only'

import config from '@payload-config'
import { getPayload, type Where } from 'payload'

import type { Membership } from '@/payload-types'

/** Faqat guvohnomasi bor ariza; topilmasa yoki kalit noto‘g‘ri bo‘lsa — null */
async function bitta(where: Where): Promise<Membership | null> {
  const payload = await getPayload({ config })
  const r = await payload.find({ collection: 'memberships', where, limit: 1, depth: 0, pagination: false, overrideAccess: true })
  const m = r.docs[0]
  return m?.certNo ? m : null
}

/** A’zoning shaxsiy sahifasi kaliti bo‘yicha */
export const tokenBoyicha = async (t: string) => (/^[\w-]{32}$/.test(t) ? bitta({ certToken: { equals: t } }) : null)

/** QR koddagi ochiq tekshiruv kodi bo‘yicha */
export const kodBoyicha = async (k: string) => (/^[A-Z2-9]{12}$/.test(k) ? bitta({ certCode: { equals: k } }) : null)
