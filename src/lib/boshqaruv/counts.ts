import 'server-only'

import { getPayloadClient } from './auth'
import { bugunSana } from '@/lib/guvohnoma/muddat'

import { kutSharti } from './inbox'
import type { CountKey, Role } from './menu'

const INBOX: Exclude<CountKey, 'ijro' | 'tg-chats' | 'leader-requests' | 'org-materials' | 'org-appeals'>[] = ['appeals', 'memberships', 'officers', 'level-requests', 'volunteers', 'achievements', 'text-errors']

/** Javob kutayotgan xabarlar soni (yon menyu va bosh sahifa bir xil sonni ko‘rsatadi) — faqat ularni körişga ruxsati bor rollar uçun */
export async function getCounts(role: Role): Promise<Partial<Record<CountKey, number>>> {
  const payload = await getPayloadClient()
  const material = role === 'operator' ? 0 : await payload.count({ collection: 'org-materials', where: { status: { in: ['navbatda', 'korilmoqda'] } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  const etiroz = role === 'operator' ? 0 : await payload.count({ collection: 'org-appeals', where: { status: { equals: 'yangi' } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  if (role !== 'admin' && role !== 'operator') return { 'org-materials': material, 'org-appeals': etiroz }
  // bu arizalar bo‘yicha qarorni faqat administrator qabul qiladi: operatorga “kutmoqda” deb ko‘rsatilmaydi
  const FAQAT_ADMIN: string[] = ['memberships', 'officers', 'level-requests']
  const res = await Promise.all(
    INBOX.map((collection) =>
      role === 'operator' && FAQAT_ADMIN.includes(collection) ? 0 :
      payload
        .count({ collection, where: kutSharti(collection), overrideAccess: true })
        .then((r) => r.totalDocs)
        .catch(() => 0),
    ),
  )
  // Kengash qarorini kutayotgan natijalar va yetakchida muddati o‘tganlar
  const ijro = await payload.count({ collection: 'appeals', where: { or: [{ ijro: { equals: 'natija' } }, { and: [{ ijro: { equals: 'yetakchida' } }, { ijroMuddat: { less_than: bugunSana() } }] }] }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  const suhbat = await payload.count({ collection: 'tg-chats', where: { and: [{ kutAt: { exists: true } }, { closed: { not_equals: true } }] }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  const sorov = role === 'admin' ? await payload.count({ collection: 'leader-requests', where: { status: { equals: 'kutmoqda' } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0) : 0
  return { ...Object.fromEntries(INBOX.map((k, i) => [k, res[i]])), ijro, 'tg-chats': suhbat, 'leader-requests': sorov, 'org-materials': material, 'org-appeals': etiroz }
}
