import 'server-only'

import { SITE } from '@/lib/seo'
import { db } from '@/lib/tgchat/yozish'

import { kabinetMalumot } from './malumot'
import { korinishOqi } from './yutuq-turi'

export const pubHavola = (token: string) => `${SITE}/uz/portfolio/${token}`

/** QR orqali ochiladigan sahifa ma’lumoti. Egasi yopgan yoki amaldagi guvohnomasi qolmagan bo‘lsa — null. Faqat egasi tanlagan qismlar qaytadi */
export async function ochiqMalumot(token: string) {
  if (!/^[\w-]{24}$/.test(token)) return null
  const chat = (await (await db()).find({ collection: 'tg-chats', where: { and: [{ pubToken: { equals: token } }, { pubOn: { equals: true } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
  if (!chat) return null
  const m = await kabinetMalumot(chat)
  if (!m.amal.azo && !m.amal.vol && !m.amal.rahbar) return null
  const kor = new Set(korinishOqi(chat.pubKor))
  return {
    ism: m.ism,
    joy: kor.has('joy') ? m.joy : '',
    suratId: kor.has('surat') ? m.suratId : null,
    guvohnomalar: kor.has('guvohnoma') ? m.amal : null,
    unvon: kor.has('guvohnoma') ? m.unvon : [],
    // tekshirilayotgani va dalilsizi faqat egasi ruxsat bersa; rad etilgani hech qachon chiqmaydi
    yutuqlar: m.yutuqlar.filter((y) => y.status === 'qabul' || (kor.has('ozi') && y.status !== 'rad')),
    guruh: kor,
    soatlar: kor.has('soat') ? m.soatlar : [],
    jami: m.jami,
  }
}
