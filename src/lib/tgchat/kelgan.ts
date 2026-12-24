import 'server-only'

import type { TgChat } from '@/payload-types'

import { kodYubor } from './tasdiq'
import { db, matnYubor, yoz } from './yozish'

type User = { id: number; first_name?: string; last_name?: string; username?: string }
type Fayl = { file_id: string; file_name?: string }
type Msg = {
  message_id: number
  chat: { id: number; type: string }
  from?: User
  text?: string
  caption?: string
  photo?: Fayl[]
  document?: Fayl
  voice?: Fayl
  audio?: Fayl
  video?: Fayl
  video_note?: Fayl
  contact?: { phone_number: string; first_name?: string }
  location?: { latitude: number; longitude: number }
}
export type Update = { update_id: number; message?: Msg; my_chat_member?: { chat: { id: number; type: string }; new_chat_member: { status: string } } }

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

async function suhbat(u: User): Promise<TgChat> {
  const payload = await db()
  const chatId = String(u.id)
  const data = { username: u.username ?? null, name: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 120) || null, blocked: false }
  const top = async () => (await payload.find({ collection: 'tg-chats', where: { chatId: { equals: chatId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
  const bor = await top()
  if (bor) {
    if (bor.username === data.username && bor.name === data.name && !bor.blocked) return bor
    return payload.update({ collection: 'tg-chats', id: bor.id, data, overrideAccess: true })
  }
  try {
    return await payload.create({ collection: 'tg-chats', data: { chatId, ...data }, overrideAccess: true })
  } catch (e) {
    const boshqasi = await top() // bir vaqtda ikkita xabar kelganda biri yaratib ulgurgan
    if (boshqasi) return boshqasi
    throw e
  }
}

/** Bitta odam botni xabarga ko‘mib tashlamasin: daqiqasiga 30 ta */
const oqim = new Map<number, number[]>()
function kop(id: number) {
  const now = Date.now()
  if (oqim.size > 5000) for (const [k, v] of oqim) if (now - v[v.length - 1] > 60_000) oqim.delete(k)
  const l = (oqim.get(id) ?? []).filter((t) => now - t < 60_000)
  l.push(now)
  oqim.set(id, l.slice(-31))
  return l.length > 30
}

/** Botga kelgan yangilanish: “Start”, xabar, fayl, botni bloklash. Faqat shaxsiy yozishma qabul qilinadi. */
export async function kelgan(u: Update): Promise<void> {
  const b = u.my_chat_member
  if (b && b.chat.type === 'private') {
    const blocked = b.new_chat_member.status === 'kicked'
    await (await db()).update({ collection: 'tg-chats', where: { chatId: { equals: String(b.chat.id) } }, data: { blocked }, overrideAccess: true })
    return
  }
  const m = u.message
  if (!m?.from || m.chat.type !== 'private' || kop(m.from.id)) return
  const chat = await suhbat(m.from)

  const start = /^\/start(?:\s+(\S+))?/.exec(m.text ?? '')
  if (start) {
    if (start[1] && (await kodYubor(start[1], chat))) return
    await matnYubor(
      chat,
      start[1]
        ? 'Tasdiqlash havolasining muddati tugagan. Iltimos, saytdagi shaklda tasdiqlashni qaytadan boshlang.'
        : `Assalomu alaykum! Bu O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashining rasmiy boti. Savol yoki murojaatingizni shu yerga yozing, Kengash xodimlari javob beradi.\n\nA’zo bo‘lish: ${SITE}/uz/boglanish/azo-bolish`,
    )
    return
  }

  const [f, kind] = m.photo?.length
    ? ([m.photo[m.photo.length - 1], 'rasm'] as const)
    : m.document
      ? ([m.document, 'fayl'] as const)
      : (m.voice ?? m.audio)
        ? ([(m.voice ?? m.audio)!, 'ovoz'] as const)
        : (m.video ?? m.video_note)
          ? ([(m.video ?? m.video_note)!, 'video'] as const)
          : ([null, undefined] as const)
  const text =
    m.text ??
    m.caption ??
    (m.contact ? `Kontakt: ${m.contact.first_name ?? ''} ${m.contact.phone_number}` : m.location ? `Joylashuv: ${m.location.latitude}, ${m.location.longitude}` : f ? '' : 'Bu turdagi xabar panelda ko‘rsatilmaydi.')
  const yangi = await yoz(chat.id, { dir: 'in', text: text.slice(0, 5000), fileId: f?.file_id, fileName: f?.file_name?.slice(0, 200), fileKind: kind, key: `${chat.chatId}:${m.message_id}` })

  // javob kutayotgan birinchi xabarga avtomatik tasdiq (12 soatda bir marta)
  const oldin = chat.lastAt ? Date.now() - new Date(chat.lastAt).getTime() : Infinity
  if (yangi && oldin > 12 * 3600_000) await matnYubor(chat, 'Xabaringiz qabul qilindi. Kengash xodimlari shu yerda javob beradi.').catch(() => null)
}
