import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { cookies } from 'next/headers'

import { yetakchiCookie } from '@/lib/guvohnoma/yetakchi-sessiya'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { TgChat } from '@/payload-types'

/**
 * Shaxsiy kabinet sessiyasi. Kabinet tasdiqlangan Telegram hisobiga tegishli: shu hisobdagi a’zolik, volontyorlik va yetakchilik
 * bitta joyda ko‘rinadi. Cookie’da faqat imzolangan yozuv: “hisob . muddati . imzo”. Imzo parol xeshi va versiyaga bog‘langan:
 * parol almashsa yoki “Hamma qurilmalardan chiqish” bosilsa, boshqa sessiyalar shu zahoti yopiladi.
 */
const NOM = 'kabinet'
const KUN = 30
const imzo = (c: TgChat, tugash: number) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`kabinet:${c.id}:${tugash}:${c.kabinetVer ?? 0}:${c.kabinetHash ?? ''}`).digest('base64url')
const top = async (id: number) => (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })

/** `yangi: false` — odam shu lahzada qayta tasdiqlanmagan: kabinet ochiladi, lekin guvohnomani o‘zgartirish uchun qayta kirish so‘raladi */
export async function kabinetOch(id: number, yangi = true): Promise<void> {
  const c = await top(id)
  if (!c || !process.env.PAYLOAD_SECRET) throw new Error('sessiya ochilmadi')
  const tugash = Math.floor(Date.now() / 1000) + KUN * 86_400 - (yangi ? 0 : 3600)
  ;(await cookies()).set(NOM, `${c.id}.${tugash}.${imzo(c, tugash)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: KUN * 86_400 })
}

/** Chiqish: cookie o‘chadi va shu sessiya serverda ham yopiladi (boshqa qurilmalar ochiq qoladi) */
export async function kabinetYop(): Promise<void> {
  const c = await kabinetChat()
  const tugash = (await cookies()).get(NOM)?.value.split('.')[1]
  if (c && tugash) {
    const hozir = Date.now() / 1000
    const l = [...(c.kabinetYopiq ?? '').split(',').filter((x) => Number(x) > hozir), tugash].slice(-60)
    await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "kabinet_yopiq" = ${l.join(',')} WHERE "id" = ${c.id}`)
  }
  ;(await cookies()).delete(NOM)
}

/** Faqat shaxsiy kabinet cookie’si bo‘yicha */
export async function kabinetCookie(): Promise<TgChat | null> {
  const x = /^(\d{1,9})\.(\d{10})\.([\w-]{43})$/.exec((await cookies()).get(NOM)?.value ?? '')
  if (!x || !process.env.PAYLOAD_SECRET || Number(x[2]) * 1000 < Date.now()) return null
  const c = await top(Number(x[1]))
  if (!c || (c.kabinetYopiq ?? '').split(',').includes(x[2])) return null
  return timingSafeEqual(Buffer.from(imzo(c, Number(x[2]))), Buffer.from(x[3])) ? c : null
}

/** Kabinetga kirgan odamning Telegram hisobi; kirilmagan bo‘lsa — null. Yetakchi bo‘lib kirgan odamning shaxsiy qismi ham ochiq (yetakchi-sessiya.ts) */
export async function kabinetChat(): Promise<TgChat | null> {
  const c = await kabinetCookie()
  if (c) return c
  const chat = (await yetakchiCookie())?.tgChat
  const id = chat && typeof chat === 'object' ? chat.id : chat
  return id ? await top(id) : null
}

/** Faqat shu qurilmada unutiladi: boshqa odam yetakchi bo‘lib kirganda oldingi shaxsiy kabinet qolib ketmasin */
export const kabinetUnut = async (): Promise<void> => void (await cookies()).delete(NOM)

/** Oxirgi 10 daqiqada kirilgan. Muddat faqat imzosi tekshirilgan shaxsiy cookie’dan olinadi: kabinet yetakchi cookie’si bilan ochilgan bo‘lsa, qayta kirish so‘raladi */
export async function yangiKirgan(): Promise<boolean> {
  if (!(await kabinetCookie())) return false
  const tugash = Number((await cookies()).get(NOM)?.value.split('.')[1])
  return tugash - KUN * 86_400 > Date.now() / 1000 - 600
}

/** Guvohnomani o‘zgartirish uchun: shu hisob kabineti ochiq va oxirgi 10 daqiqada kirilgan. Ochiq qolgan qurilmadan birov o‘zgartirolmasin */
export async function yangiEgasi(tgChat: unknown): Promise<TgChat | null> {
  const c = await kabinetChat()
  return c && c.id === tgChat && (await yangiKirgan()) ? c : null
}

/** Boshqa hamma qurilmadagi sessiyalar yopiladi */
export const versiyaOshir = async (id: number) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "kabinet_ver" = COALESCE("kabinet_ver", 0) + 1 WHERE "id" = ${id}`))

// asosiy to‘siq — manzil bo‘yicha chegara (rate-limit.ts); bu son kichik bo‘lsa, raqamni bilgan begona egasining kirishini yopib qo‘yadi
const KUNLIK_XATO = 1000
/** Parol urinishi solishtirishdan OLDIN va bitta amal bilan sanaladi */
export async function urinishBor(id: number): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" SET
      "kabinet_xato" = CASE WHEN "kabinet_xato_at" > now() - interval '1 day' THEN COALESCE("kabinet_xato", 0) + 1 ELSE 1 END,
      "kabinet_xato_at" = CASE WHEN "kabinet_xato_at" > now() - interval '1 day' THEN "kabinet_xato_at" ELSE now() END
    WHERE "id" = ${id} AND ("kabinet_xato_at" IS NULL OR "kabinet_xato_at" <= now() - interval '1 day' OR COALESCE("kabinet_xato", 0) < ${KUNLIK_XATO}) RETURNING "id"`)
  return r.rows.length > 0
}
export const urinishTozala = async (id: number) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "kabinet_xato" = 0, "kabinet_xato_at" = NULL WHERE "id" = ${id}`))
