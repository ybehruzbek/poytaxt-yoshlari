import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { isTil, type Til } from '@/lib/til/til'
import type { TgChat } from '@/payload-types'

import { tg } from './api'
import { tilUnut } from './til-kesh'
import { type Tugma } from './yozish'

export const TIL_BUYRUQ = /^\/(?:til|lang|language)\b/i
const TUGMALAR = [[{ text: 'O‘zbekcha', callback_data: 'l:uz' }, { text: 'Русский', callback_data: 'l:ru' }]]

/** Birinchi “Start”da va /til buyrug‘ida so‘raladi */
export const tilSora = async (chat: TgChat): Promise<void> => void (await tg('sendMessage', { chat_id: chat.chatId, text: 'Tilni tanlang\nВыберите язык', reply_markup: { inline_keyboard: TUGMALAR as Tugma[][] } }))

export async function tilBelgila(id: number, til: Til): Promise<void> {
  const { drizzle } = await import('./yozish')
  const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "til" = ${til} WHERE "id" = ${id} RETURNING "chat_id"`)
  const chat = r.rows[0]?.chat_id
  if (typeof chat === 'string') tilUnut(chat)
}

/** Til tugmasi bosildi: tanlov saqlanadi, tugmalar olib tashlanadi. Tugma noto‘g‘ri bo‘lsa — null */
export async function tilTugma(chat: TgChat, data: string, msg: number): Promise<Til | null> {
  const til = data.slice(2)
  if (!isTil(til)) return null
  await tilBelgila(chat.id, til)
  await tg('deleteMessage', { chat_id: chat.chatId, message_id: msg }).catch(() => null)
  return til
}
