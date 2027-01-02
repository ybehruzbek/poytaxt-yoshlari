import 'server-only'

import config from '@payload-config'
import { sql } from '@payloadcms/db-postgres'
import { getPayload } from 'payload'

import { mavzuTop } from '@/lib/mavzu'
import { umumiyTozala } from '@/lib/umumiy'
import type { TgChat, TgMessage } from '@/payload-types'

import { sekin, tg, TgXato } from './api'
import type { Tugma as Havola } from './stori'
import { kalitYop } from './yop'

export const db = () => getPayload({ config })
export type Tx = { execute: (q: unknown) => Promise<{ rows: Record<string, unknown>[] }> }
export const drizzle = async () => ((await db()).db as unknown as { drizzle: Tx & { transaction: <T>(f: (tx: Tx) => Promise<T>) => Promise<T> } }).drizzle

const USTUN = { username: 'username', name: 'name', phone: 'phone', blocked: 'blocked', closed: 'closed', unread: 'unread', kutAt: 'kut_at', mavzu: 'mavzu', mavzuQol: 'mavzu_qol', mavzuAt: 'mavzu_at', tadbirYoq: 'tadbir_yoq', ytElonYoq: 'yt_elon_yoq', tuzilma: 'tuzilma', ismRu: 'ism_ru', kabinetHash: 'kabinet_hash', pubOn: 'pub_on', pubKor: 'pub_kor', pubToken: 'pub_token' } as const
/**
 * Suhbat yozuvining faqat aytilgan ustunlarini yozadi. Payload `update` hamma ustunni qayta yozardi: shu lahzada kelgan savolning
 * “javob kutmoqda” belgisi o‘chib, u navbatdan tushib qolardi. Shuning uchun `tg-chats` ga Payload `update` ishlatilmaydi.
 */
export async function chatYoz(id: number, data: Partial<Pick<TgChat, keyof typeof USTUN>>): Promise<void> {
  const l = (Object.keys(data) as (keyof typeof USTUN)[]).map((k) => sql`${sql.identifier(USTUN[k])} = ${data[k] ?? null}`)
  if (!l.length) return
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET ${sql.join(l, sql`, `)}, "updated_at" = now() WHERE "id" = ${id}`)
  umumiyTozala()
}

/** Xabar ostidagi tugma: havola yoki botning o‘zi javob beradigan amal */
/** Bot tugmasi saytimizga olib borsa, sahifa brauzerda emas, Telegram ichida ochiladi. Odam u yerda imzo bilan taniladi, bir martalik kalit kerak emas */
const ILDIZ = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
const ichkarida = (t: Tugma): Tugma => {
  if (!('url' in t) || t.tashqi || !ILDIZ.startsWith('https://') || !t.url.startsWith(`${ILDIZ}/`)) return 'url' in t ? { text: t.text, url: t.url } : t
  return { text: t.text, web_app: { url: t.url.replace(/#tg=.*$/, '') } }
}
export type Tugma = (Havola & { /** kompyuter yoki Telegram Web uchun: brauzerda ochiladi */ tashqi?: boolean }) | { text: string; callback_data: string } | { text: string; web_app: { url: string } }
type Kind = NonNullable<TgMessage['fileKind']>
type Yozuv = { dir: 'in' | 'out' | 'tizim'; text?: string; fileId?: string; fileName?: string; fileKind?: Kind; by?: string; key?: string; /** javobini bot bergan: xodimdan javob kutilmaydi */ botda?: boolean; /** murojaatga rasmiy javob: odamning alohida savoli navbatda qoladi */ savolQolsin?: boolean }
/** Faqat buyruqning o‘zi: “/yordam”. Ortidan gap yozilgan bo‘lsa (“/yordam guvohnoma kelmadi”), u oddiy savol hisoblanadi */
export const BUYRUQ = /^\/\w+(?:@\w+)?\s*$/

/** Xabarni suhbatga yozadi; shu xabar allaqachon yozilgan bo‘lsa (Telegram qayta yuborsa) — false */
export async function yoz(chat: number, { botda, savolQolsin, ...y }: Yozuv): Promise<boolean> {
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
  const buyruq = BUYRUQ.test(x.text ?? '')
  if (x.dir === 'in' && !buyruq && !botda) await mavzuYangila(chat, x.text ?? '', x.fileKind)
  if (botda) return (await d.execute(sql`UPDATE "tg_chats" SET "last_text" = ${qisqa}, "last_at" = now() WHERE "id" = ${chat}`), true)
  await d.execute(
    x.dir === 'in'
      ? sql`UPDATE "tg_chats" SET "unread" = COALESCE("unread", 0) + 1, "closed" = false, "last_text" = ${qisqa}, "last_at" = now()${buyruq ? sql`` : sql`, "kut_at" = COALESCE("kut_at", now())`} WHERE "id" = ${chat}`
      : // savol javobsiz turganda botning avtomatik xabari ro‘yxatda odamning so‘zini yopib qo‘ymaydi
        sql`UPDATE "tg_chats" SET "last_text" = ${x.by ? sql`${qisqa}` : sql`CASE WHEN "kut_at" IS NULL THEN ${qisqa} ELSE "last_text" END`}, "last_at" = now()${x.by && !savolQolsin && !x.by.startsWith('raqam:') ? sql`, "kut_at" = NULL` : sql``} WHERE "id" = ${chat}`,
  )
  umumiyTozala()
  return true
}

/**
 * Yangi xabar suhbat mavzusini yangilaydi. Matndan aniqlanmasa (“ha, shunday”), uch kun ichidagi avvalgi mavzu qoladi;
 * xodim qo‘lda tanlagani ham shu savol davomida o‘zgarmaydi.
 */
export async function mavzuYangila(chat: number, matn: string, fayl?: string | null): Promise<void> {
  const m = mavzuTop(matn, fayl)
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET
    "mavzu" = CASE WHEN "mavzu" IS NOT NULL AND "mavzu_at" > now() - interval '3 days' AND ("mavzu_qol" IS TRUE OR ${m} = 'boshqa') THEN "mavzu" ELSE ${m} END,
    "mavzu_qol" = ("mavzu_qol" IS TRUE AND "mavzu" IS NOT NULL AND "mavzu_at" > now() - interval '3 days'),
    "mavzu_at" = now() WHERE "id" = ${chat}`)
}

/** Bot javob bera olmagan xabarning yozuvi olib tashlanadi: Telegram uni qayta yuborganda yangidan ko‘riladi */
export const yozuvOchir = async (key: string) => (await drizzle()).execute(sql`DELETE FROM "tg_messages" WHERE "key" = ${key} AND "dir" = 'in'`).catch(() => null)

type Yuborilgan = { message_id: number; document?: { file_id: string }; photo?: { file_id: string }[] }

const bloklandi = async (chat: number, e: unknown) => (await import('./blok')).blokXatosi(chat, e).catch(() => null)

/** Kengash yozsa yoki “shu yerga yozing” deb so‘rasa, a’zoning yetakchi bilan ochiq suhbati yopiladi: javobi Kengashga keladi */
const kengashga = async (chat: number, by?: string, text = '') => {
  if (by || /shu yerga yozing/i.test(text)) await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "yt_rejim" = NULL, "yt_rejim_at" = NULL WHERE "id" = ${chat} AND "yt_rejim" IS NOT NULL`)
}

/** Matn yuborish. `by` — xodim ismi; bo‘lmasa, botning avtomatik xabari. `tugmalar` — xabar ostidagi havolalar, har qatorda ikkitadan */
export async function matnYubor(chat: TgChat, text: string, by?: string, tugmalar: Tugma[] = [], savolQolsin = false): Promise<void> {
  try {
    const m = await tg<Yuborilgan>('sendMessage', { chat_id: chat.chatId, text, link_preview_options: { is_disabled: true }, ...(tugmalar.length ? { reply_markup: { inline_keyboard: tugmalar.flatMap((_, i) => (i % 2 ? [] : [tugmalar.slice(i, i + 2).map(ichkarida)])) } } : {}) })
    await yoz(chat.id, { dir: 'out', text, by, savolQolsin, key: `${chat.chatId}:${m.message_id}` })
    await kengashga(chat.id, by, text)
  } catch (e) {
    await bloklandi(chat.id, e)
    throw e
  }
}

export async function faylYubor(chat: TgChat, f: { data: Buffer; nom: string; tur: string; rasm?: boolean; belgi?: { type: string; offset: number; length: number }[]; tugmalar?: Tugma[] }, izoh?: string, by?: string, savolQolsin = false): Promise<void> {
  const fd = new FormData()
  fd.set('chat_id', chat.chatId)
  if (izoh) fd.set('caption', izoh.slice(0, 1024))
  if (izoh && f.belgi) fd.set('caption_entities', JSON.stringify(f.belgi))
  if (f.tugmalar?.length) fd.set('reply_markup', JSON.stringify({ inline_keyboard: f.tugmalar.map((t) => [ichkarida(t)]) }))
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
      savolQolsin,
      key: `${chat.chatId}:${m.message_id}`,
    })
    await kengashga(chat.id, by, izoh)
  } catch (e) {
    await bloklandi(chat.id, e)
    throw e
  }
}
