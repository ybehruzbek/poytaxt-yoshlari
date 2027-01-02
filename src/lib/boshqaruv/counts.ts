import 'server-only'

import type { Where } from 'payload'

import { getPayloadClient } from './auth'
import { nomzodSoni } from '@/lib/guvohnoma/bosqich-ruxsat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'

import { kutSharti } from './inbox'
import type { CountKey, Role } from './menu'
import { navbatSoni } from './suhbat'
import { suratSoni } from './suratlar'

const INBOX: Exclude<CountKey, 'ijro' | 'appeals' | 'leader-requests' | 'org-materials' | 'org-appeals' | 'student-orgs' | 'bosqich-nomzod' | 'suratlar'>[] = ['memberships', 'officers', 'level-requests', 'volunteers', 'text-errors']

/** Javob kutayotgan xabarlar soni (yon menyu va bosh sahifa bir xil sonni ko‘rsatadi) — faqat ularni körişga ruxsati bor rollar uçun */
export async function getCounts(role: Role): Promise<Partial<Record<CountKey, number>>> {
  const payload = await getPayloadClient()
  // bitta son olinmasa, menyu ochilaveradi, lekin xato jurnalga yoziladi: “0” ish yo‘q degani emas
  const son = (collection: Parameters<typeof payload.count>[0]['collection'], where: Where) =>
    payload.count({ collection, where, overrideAccess: true }).then((r) => r.totalDocs).catch((e) => (logError(`menyu-son-${collection}`, e), 0))
  const kontent = role !== 'operator'
  const kiruvchi = role === 'admin' || role === 'operator'
  // bu arizalar bo‘yicha qarorni faqat administrator qabul qiladi: operatorga “kutmoqda” deb ko‘rsatilmaydi
  const FAQAT_ADMIN: string[] = ['memberships', 'officers', 'level-requests']
  const [material, etiroz, res, ijro, navbat, sorov, tuzilma, nomzod, suratlar] = await Promise.all([
    kontent ? son('org-materials', { status: { in: ['navbatda', 'korilmoqda'] } }) : 0,
    kontent ? son('org-appeals', { status: { equals: 'yangi' } }) : 0,
    kiruvchi ? Promise.all(INBOX.map((c) => (role === 'operator' && FAQAT_ADMIN.includes(c) ? 0 : son(c, kutSharti(c))))) : [],
    // Kengash qarorini kutayotgan natijalar va yetakchida muddati o‘tganlar
    kiruvchi ? son('appeals', { or: [{ ijro: { equals: 'natija' } }, { and: [{ ijro: { equals: 'yetakchida' } }, { ijroMuddat: { less_than: bugunSana() } }] }] }) : 0,
    // murojaat va suhbatlar bitta navbatda
    kiruvchi ? navbatSoni().then((r) => r.n).catch((e) => (logError('menyu-son-suhbat', e), 0)) : 0,
    role === 'admin' ? son('leader-requests', { status: { equals: 'kutmoqda' } }) : 0,
    role === 'admin' ? Promise.all([son('student-orgs', { status: { equals: 'kengashda' } }), son('student-org-news', { status: { equals: 'kutmoqda' } })]).then(([a, b]) => a + b) : 0,
    role === 'admin' ? nomzodSoni().then((n) => n.faol + n.tashabbuskor + n.peshqadam).catch((e) => (logError('menyu-son-nomzod', e), 0)) : 0,
    kiruvchi ? suratSoni().then((n) => n.azo + n.volontyor + (role === 'admin' ? n.rahbar : 0)).catch((e) => (logError('menyu-son-surat', e), 0)) : 0,
  ])
  if (!kiruvchi) return { 'org-materials': material, 'org-appeals': etiroz }
  return { ...Object.fromEntries(INBOX.map((k, i) => [k, res[i]])), appeals: navbat, ijro, 'leader-requests': sorov, 'student-orgs': tuzilma, 'bosqich-nomzod': nomzod, suratlar, 'org-materials': material, 'org-appeals': etiroz }
}
