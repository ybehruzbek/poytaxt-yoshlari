import 'server-only'

import { logError } from '@/lib/log-error'

import { getPayloadClient, getUser } from './auth'
import type { InboxSlug } from './inbox-config'
import { sanaVaqt } from './vaqt'

/** Qarorni tarixga yozadi. Yozib bo‘lmasa, amalning o‘zi bekor bo‘lmaydi: xato serverdagi jurnalga tushadi va false qaytadi (maxfiy ma’lumot faqat true bo‘lsa ochiladi). `kim` — botda qaror qilgan xodim (u yerda panel sessiyasi yo‘q) */
export async function qayd(tur: InboxSlug, yozuv: number | number[], amal: string, izoh?: string, kim?: { id: number; name: string }): Promise<boolean> {
  try {
    const u = kim ?? (await getUser())
    if (!u) return false
    const payload = await getPayloadClient()
    for (const y of Array.isArray(yozuv) ? yozuv : [yozuv]) await payload.create({ collection: 'xodim-jurnali', data: { tur, yozuv: y, amal, izoh: izoh?.slice(0, 500) || undefined, kim: u.name, xodim: u.id }, overrideAccess: true })
    return true
  } catch (e) {
    logError('xodim-jurnali', e)
    return false
  }
}

export type JurnalQator = { id: number; vaqt: string; kim: string; amal: string; izoh: string }
export async function tarix(tur: InboxSlug, yozuv: number): Promise<JurnalQator[]> {
  const r = await (await getPayloadClient()).find({ collection: 'xodim-jurnali', where: { and: [{ tur: { equals: tur } }, { yozuv: { equals: yozuv } }] }, sort: '-id', limit: 50, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.map((d) => ({ id: d.id, vaqt: sanaVaqt(d.createdAt), kim: d.kim, amal: d.amal, izoh: d.izoh ?? '' }))
}
