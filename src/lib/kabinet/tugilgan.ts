import 'server-only'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { blokOgohi, shaxsYozuvlari, type Tug } from '@/lib/guvohnoma/rahbar-azolik'
import { TUZATISH } from '@/lib/guvohnoma/takror'
import { db } from '@/lib/tgchat/yozish'

export type TugHolati = { kim: { lastName: string; firstName: string }; tug: Tug; sanaKerak: boolean; joyKerak: boolean; /** a’zoligi yo‘q yetakchi yoki koordinator */ azolikKerak: boolean; /** uning arizasi yoki guvohnomasi */ rahbar: number | null; /** botni bloklagani uchun guvohnomasi bekor qilingan: rozilikdan oldin qoida aytiladi */ ogoh: boolean }

/** Kabinet egasining tug‘ilgan sanasi, joyi va a’zoligidan nima yetishmaydi. Hech qanday arizasi bo‘lmasa — null */
export async function tugHolati(chat: number): Promise<TugHolati | null> {
  const p = await db()
  const o = { where: { tgChat: { equals: chat } }, sort: '-createdAt', limit: 50, depth: 0, pagination: false, overrideAccess: true } as const
  const [a, r, v] = await Promise.all([p.find({ collection: 'memberships', ...o }), p.find({ collection: 'officers', ...o }), p.find({ collection: 'volunteers', ...o })])
  const amalda = (x: { certNo?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null; status?: string | null }) => !!x.certNo && guvohnomaHolati(x, bugunSana()) === 'haqiqiy'
  const rahbar = r.docs.find(amalda) ?? r.docs.find((x) => !x.certNo && (x.status === 'yangi' || x.status === 'tavsiya')) ?? null
  const azolar = a.docs.filter((m) => m.checkReason !== TUZATISH || m.certNo)
  // hisob egasi: avval amaldagi a’zo, keyin rahbar, keyin qolgan arizalari
  const kim = azolar.find(amalda) ?? rahbar ?? azolar[0] ?? v.docs.find((x) => x.firstName && x.lastName)
  if (!kim?.firstName || !kim.lastName) return null
  const k = { lastName: kim.lastName, firstName: kim.firstName }
  const s = await shaxsYozuvlari(chat, k)
  const hisob = await p.findByID({ collection: 'tg-chats', id: chat, depth: 0, overrideAccess: true, disableErrors: true })
  const men = s.rahbar.find((x) => x.id === rahbar?.id) ?? null
  return { kim: k, tug: s.tug, sanaKerak: !s.tug.birthDate, joyKerak: !s.tug.birthRegion, azolikKerak: !!men && !s.amalda && !s.azo.some((m) => m.status === 'tekshir'), rahbar: men?.id ?? null, ogoh: hisob ? await blokOgohi(hisob) : false }
}
