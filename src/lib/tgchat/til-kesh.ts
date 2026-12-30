import { sql } from '@payloadcms/db-postgres'

import { isTil, type Til } from '@/lib/til/til'

/** Chatning tili bir daqiqa eslab turiladi: ommaviy xabarda har odam uchun bitta so‘rov yetadi */
const kesh = new Map<string, { til: Til; t: number }>()
export const tilUnut = (chatId: string) => void kesh.delete(chatId)
/** Tugma bosilganda Telegram chat raqamini so‘ramaydi: kim bosgani shu yerda turadi */
const tugma = new Map<string, string>()
export function tugmaKimniki(id: string, kim: string) {
  if (tugma.size > 2000) tugma.clear()
  tugma.set(id, kim)
}

export async function chatTili(body: Record<string, unknown> | FormData | undefined): Promise<Til> {
  if (!body) return 'uz'
  const ol = (k: string) => (body instanceof FormData ? body.get(k) : body[k])
  const cb = ol('callback_query_id')
  const chat = String(ol('chat_id') ?? (cb ? (tugma.get(String(cb)) ?? '') : ''))
  if (!/^\d{1,16}$/.test(chat)) return 'uz' // guruh va kanallar
  const k = kesh.get(chat)
  if (k && Date.now() - k.t < 60_000) return k.til
  if (kesh.size > 5000) kesh.clear()
  try {
    const { drizzle } = await import('./yozish')
    const r = await (await drizzle()).execute(sql`SELECT "til" FROM "tg_chats" WHERE "chat_id" = ${chat} LIMIT 1`)
    const til = isTil(r.rows[0]?.til) ? (r.rows[0].til as Til) : 'uz'
    kesh.set(chat, { til, t: Date.now() })
    return til
  } catch {
    return 'uz' // til aniqlanmasa ham xabar ketadi
  }
}
