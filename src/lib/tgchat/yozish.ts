import 'server-only'

import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import type { TgChat, TgMessage } from '@/payload-types'

import { sekin, tg, TgXato } from './api'
import type { Tugma as Havola } from './stori'
import { kalitYop } from './yop'

export const db = () => getPayload({ config })
export type Tx = { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
export const drizzle = async () => ((await db()).db as unknown as { drizzle: Tx & { transaction: <T>(f: (tx: Tx) => Promise<T>) => Promise<T> } }).drizzle

/** Xabar ostidagi tugma: havola yoki botning o‘zi javob beradigan amal */
export type Tugma = Havola | { text: string; callback_data: string }
type Kind = NonNullable<TgMessage['fileKind']>
type Yozuv = { dir: 'in' | 'out' | 'tizim'; text?: string; fileId?: string; fileName?: string; fileKind?: Kind; by?: string; key?: string; /** javobini bot bergan: xodimdan javob kutilmaydi */ botda?: boolean }

/** Xabarni suhbatga yozadi; shu xabar allaqachon yozilgan bo‘lsa (Telegram qayta yuborsa) — false */
export async function yoz(chat: number, { botda, ...y }: Yozuv): Promise<boolean> {
  const x = y.text ? { ...y, text: kalitYop(y.text) } : y
  const payload = await db()
  if (x.key) {
    const bor = await payload.count({ collection: 'tg-messages', where: { key: { equals: x.key } }, overrideAccess: true })
    if (bor.totalDocs) return false
  }
  await payload.create({ collection: 'tg-messages', data: { chat, ...x }, overrideAccess: true })
  if (x.dir === 'tizim') return true
  const qisqa = (x.text || x.fileName || 'Fayl').replace(/\s+/g, ' ').slice(0, 160)
  const d = await drizzle()
  // o‘qilmaganlar soni bitta amal bilan oshiriladi (bir vaqtda kelgan xabarlar yo‘qolmaydi); yangi xabar suhbatni qayta ochadi
  // javob kutish birinchi javobsiz xabardan boshlanadi va faqat xodim yozganda tugaydi: suhbatni ochib ko‘rish yoki botning o‘z xabari yetmaydi
  const buyruq = /^\//.test(x.text ?? '')
  if (botda) return (await d.execute(sql`UPDATE "tg_chats" SET "last_text" = ${qisqa}, "last_at" = now() WHERE "id" = ${chat}`), true)
  await d.execute(
    x.dir === 'in'
      ? sql`UPDATE "tg_chats" SET "unread" = COALESCE("unread", 0) + 1, "closed" = false, "last_text" = ${qisqa}, "last_at" = now()${buyruq ? sql`` : sql`, "kut_at" = COALESCE("kut_at", now())`} WHERE "id" = ${chat}`
      : // savol javobsiz turganda botning avtomatik xabari ro‘yxatda odamning so‘zini yopib qo‘ymaydi
        sql`UPDATE "tg_chats" SET "last_text" = ${x.by ? sql`${qisqa}` : sql`CASE WHEN "kut_at" IS NULL THEN ${qisqa} ELSE "last_text" END`}, "last_at" = now()${x.by && !x.by.startsWith('raqam:') ? sql`, "kut_at" = NULL` : sql``} WHERE "id" = ${chat}`,
  )
  return true
}

type Yuborilgan = { message_id: number; document?: { file_id: string }; photo?: { file_id: string }[] }

async function bloklandi(chat: number, e: unknown) {
  if (e instanceof TgXato && e.kod === 403) await (await db()).update({ collection: 'tg-chats', id: chat, data: { blocked: true }, overrideAccess: true }).catch(() => null)
}

/** Kengash yozsa yoki “shu yerga yozing” deb so‘rasa, a’zoning yetakchi bilan ochiq suhbati yopiladi: javobi Kengashga keladi */
const kengashga = async (chat: number, by?: string, text = '') => {
  if (by || /shu yerga yozing/i.test(text)) await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "yt_rejim" = NULL, "yt_rejim_at" = NULL WHERE "id" = ${chat} AND "yt_rejim" IS NOT NULL`)
}

/** Matn yuborish. `by` — xodim ismi; bo‘lmasa, botning avtomatik xabari. `tugmalar` — xabar ostidagi havolalar, har qatorda ikkitadan */
export async function matnYubor(chat: TgChat, text: string, by?: string, tugmalar: Tugma[] = []): Promise<void> {
  try {
    const m = await tg<Yuborilgan>('sendMessage', { chat_id: chat.chatId, text, link_preview_options: { is_disabled: true }, ...(tugmalar.length ? { reply_markup: { inline_keyboard: tugmalar.flatMap((_, i) => (i % 2 ? [] : [tugmalar.slice(i, i + 2)])) } } : {}) })
    await yoz(chat.id, { dir: 'out', text, by, key: `${chat.chatId}:${m.message_id}` })
    await kengashga(chat.id, by, text)
  } catch (e) {
    await bloklandi(chat.id, e)
    throw e
  }
}

export async function faylYubor(chat: TgChat, f: { data: Buffer; nom: string; tur: string; rasm?: boolean; belgi?: { type: string; offset: number; length: number }[] }, izoh?: string, by?: string): Promise<void> {
  const fd = new FormData()
  fd.set('chat_id', chat.chatId)
  if (izoh) fd.set('caption', izoh.slice(0, 1024))
  if (izoh && f.belgi) fd.set('caption_entities', JSON.stringify(f.belgi))
  fd.set(f.rasm ? 'photo' : 'document', new Blob([new Uint8Array(f.data)], { type: f.tur }), f.nom)
  try {
    await sekin()
    const m = await tg<Yuborilgan>(f.rasm ? 'sendPhoto' : 'sendDocument', fd, 60_000)
    await yoz(chat.id, {
      dir: 'out',
      text: izoh,
      fileId: f.rasm ? m.photo?.at(-1)?.file_id : m.document?.file_id,
      fileName: f.nom,
      fileKind: f.rasm ? 'rasm' : 'fayl',
      by,
      key: `${chat.chatId}:${m.message_id}`,
    })
    await kengashga(chat.id, by, izoh)
  } catch (e) {
    await bloklandi(chat.id, e)
    throw e
  }
}
