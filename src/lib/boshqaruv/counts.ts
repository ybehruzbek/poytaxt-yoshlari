import 'server-only'

import { getPayloadClient } from './auth'
import type { CountKey, Role } from './menu'

const INBOX: Exclude<CountKey, 'tg-chats'>[] = ['appeals', 'memberships', 'officers', 'level-requests', 'volunteers', 'achievements', 'text-errors']

/** Javob kutayotgan (holati “yangi”) xabarlar soni — faqat ularni körişga ruxsati bor rollar uçun */
export async function getCounts(role: Role): Promise<Partial<Record<CountKey, number>>> {
  if (role !== 'admin' && role !== 'operator') return {}
  const payload = await getPayloadClient()
  const res = await Promise.all(
    INBOX.map((collection) =>
      payload
        .count({ collection, where: { status: { in: collection === 'memberships' ? ['yangi', 'tekshir'] : ['yangi'] } }, overrideAccess: true })
        .then((r) => r.totalDocs)
        .catch(() => 0),
    ),
  )
  const suhbat = await payload.count({ collection: 'tg-chats', where: { unread: { greater_than: 0 } }, overrideAccess: true }).then((r) => r.totalDocs).catch(() => 0)
  return { ...Object.fromEntries(INBOX.map((k, i) => [k, res[i]])), 'tg-chats': suhbat }
}
