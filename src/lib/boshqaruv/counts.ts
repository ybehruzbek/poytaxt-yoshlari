import 'server-only'

import { getPayloadClient } from './auth'
import { kutayotgan } from './inbox'
import type { CountKey, Role } from './menu'

const INBOX: Exclude<CountKey, 'tg-chats' | 'leader-requests'>[] = ['appeals', 'memberships', 'officers', 'level-requests', 'volunteers', 'achievements', 'text-errors']

/** Javob kutayotgan xabarlar soni (yon menyu va bosh sahifa bir xil sonni ko‘rsatadi) — faqat ularni körişga ruxsati bor rollar uçun */
export async function getCounts(role: Role): Promise<Partial<Record<CountKey, number>>> {
  if (role !== 'admin' && role !== 'operator') return {}
  const payload = await getPayloadClient()
  const res = await Promise.all(
    INBOX.map((collection) =>
      payload
        .count({ collection, where: { status: { in: kutayotgan(collection) } }, overrideAccess: true })
        .then((r) => r.totalDocs)
        .catch(() => 0),
    ),
  )
  const suhbat = await payload.count({ collection: 'tg-chats', where: { unread: { greater_than: 0 } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  const sorov = role === 'admin' ? await payload.count({ collection: 'leader-requests', where: { status: { equals: 'kutmoqda' } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0) : 0
  return { ...Object.fromEntries(INBOX.map((k, i) => [k, res[i]])), 'tg-chats': suhbat, 'leader-requests': sorov }
}
