'use server'

import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { ids as toIds } from '@/lib/boshqaruv/guard'
import { setInboxStatus } from '@/lib/boshqaruv/inbox-actions'
import { kindBySlug } from '@/lib/boshqaruv/inbox-config'

import { OMMAVIY } from './ommaviy-holat'
import { ruxsatYoq } from '@/lib/boshqaruv/ruxsat'

/**
 * Bir nechta xabarga birdan holat berish. Faqat OMMAVIY dagi holatlar: odam haqidagi qarorlar va guvohnomaga
 * ta’sir qiladigan holatlar bittalab beriladi. Har bir yozuv setInboxStatus dan o‘tadi — uning hamma tekshiruvi ishlaydi.
 */
export async function ommaviyHolat(slug: string, idsIn: number[], status: string): Promise<{ ok: boolean; message: string }> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: await ruxsatYoq() }
  const kind = kindBySlug(slug)
  const st = kind?.statuses.find((s) => s.v === status)
  if (!kind || !st || !OMMAVIY[kind.slug]?.includes(status)) return { ok: false, message: 'Bu holat bir nechta yozuvga birdan berilmaydi.' }
  const tanlangan = toIds(idsIn)
  if (!tanlangan.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  // ro‘yxat ochilgandan keyin guvohnoma berilgan yoki qaror qabul qilingan yozuvlar o‘tkazib yuboriladi
  const r = await (await getPayloadClient()).find({ collection: kind.slug, where: { id: { in: tanlangan } }, limit: tanlangan.length, depth: 0, pagination: false, overrideAccess: true })
  const mos = r.docs.filter((d) => !(d as { certNo?: string | null }).certNo && (kind.slug === 'appeals' || kind.slug === 'text-errors' || !['qabul', 'rad', 'tekshir'].includes(d.status ?? '')) && d.status !== status)
  let n = 0
  for (const d of mos) if ((await setInboxStatus(kind.slug, d.id, status)).ok) n++
  return { ok: n === tanlangan.length, message: n === tanlangan.length ? `${n} ta yozuv: ${st.t}` : `${tanlangan.length} tadan ${n} tasi: ${st.t}. Qolganlari o‘zgarmadi, ularni alohida ochib ko‘ring.` }
}
