import 'server-only'

import { kutayotganBosqich } from '@/lib/guvohnoma/bosqich-ber'
import { type Daraja, guvohnomaHolati, isDaraja } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { db } from '@/lib/tgchat/yozish'
import type { Anketalar, Membership } from '@/payload-types'

import { anketaOl, anketaYoqilgan } from './baza'

/**
 * Shu Telegram hisobining amaldagi a’zoligi va anketasi qaysi bosqich uchun ochiqligi. Anketa bosqich arizasi ma’qullanganda
 * yoki Kengash so‘raganda ochiladi; oddiy a’zoda — null.
 */
export async function anketaAzosi(chat: number): Promise<{ m: Membership; daraja: Daraja; a: Anketalar | null; kutmoqda: boolean } | null> {
  const bugun = bugunSana()
  const m = (await (await db()).find({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat } }, { certNo: { exists: true } }] }, sort: '-createdAt', limit: 50, depth: 0, pagination: false, overrideAccess: true })).docs.find((x) => guvohnomaHolati(x, bugun) === 'haqiqiy')
  if (!m) return null
  const [q, a] = await Promise.all([kutayotganBosqich(m.id), anketaOl(m.id)])
  if (q) return { m, daraja: q.daraja, a, kutmoqda: true }
  if (!isDaraja(m.level) || m.level === 'azo') return null
  return a?.toliqAt || a?.sorovAt || (await anketaYoqilgan()) ? { m, daraja: m.level, a, kutmoqda: false } : null
}
