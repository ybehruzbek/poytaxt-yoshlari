import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { cookies } from 'next/headers'

import { kabinetCookie } from '@/lib/kabinet/sessiya'
import { drizzle } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { amaldagi, amaldagiMuallif, muallifByChat, yetakchiByChat, yetakchiById } from './rahbar'

/**
 * Yetakchi kabinetining sessiyasi (parol yoki Telegram tasdig‘idan keyin). Cookie’da guvohnoma kaliti emas, imzolangan yozuv turadi:
 * “yozuv raqami . muddati . imzo”. Imzo guvohnoma kaliti va parol xeshiga bog‘langan (parol yangilansa, eski sessiyalar yopiladi), har so‘rovda guvohnoma amaldaligi qayta tekshiriladi —
 * bekor qilingan yetakchi darhol chiqib ketadi.
 */
const NOM = 'yetakchi'
const KUN = 30
const imzo = (m: Officer, tugash: number) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`yetakchi:${m.id}:${tugash}:${m.certToken}:${m.kabinetHash ?? ''}:${m.kabinetVer ?? 0}`).digest('base64url')

export async function sessiyaOch(m: Officer): Promise<void> {
  if (!process.env.PAYLOAD_SECRET || !m.certToken) throw new Error('sessiya ochilmadi')
  const tugash = Math.floor(Date.now() / 1000) + KUN * 86_400
  ;(await cookies()).set(NOM, `${m.id}.${tugash}.${imzo(m, tugash)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: KUN * 86_400 })
}


/** Faqat yetakchi cookie’si bo‘yicha: shaxsiy kabinet shu orqali ochiladi (kabinet/sessiya.ts) */
export async function yetakchiCookie(): Promise<Officer | null> {
  const x = /^(\d{1,9})\.(\d{10})\.([\w-]{43})$/.exec((await cookies()).get(NOM)?.value ?? '')
  if (!x || !process.env.PAYLOAD_SECRET || Number(x[2]) * 1000 < Date.now()) return null
  const m = await yetakchiById(Number(x[1]))
  if (!m?.certToken || !(amaldagi(m) || amaldagiMuallif(m))) return null
  const k = imzo(m, Number(x[2]))
  return timingSafeEqual(Buffer.from(k), Buffer.from(x[3])) ? m : null
}

/**
 * Kabinetga kirgan odam: yetakchi yoki muallif. Muallifga faqat materiallar bo‘limi ochiq.
 * Kabinet bitta: shaxsiy kabinetga kirgan yetakchidan qayta kirish so‘ralmaydi, guvohnomasi shu Telegram hisobidan har so‘rovda topiladi.
 */
export async function sessiyaEgasi(): Promise<Officer | null> {
  const m = await yetakchiCookie()
  if (m) return m
  const c = await kabinetCookie()
  return c ? ((await yetakchiByChat(c.id)) ?? (await muallifByChat(c.id))) : null
}

/** Faqat yetakchi: a’zolar, yozishmalar va boshqa hamma amal shu tekshiruvdan o‘tadi */
export async function sessiyaYetakchisi(): Promise<Officer | null> {
  const m = await sessiyaEgasi()
  return m && amaldagi(m) ? m : null
}

/** Chiqish: cookie nusxasi boshqa joyda qolgan bo‘lsa ham ochilmaydi */
export async function sessiyaYop(): Promise<void> {
  const m = await sessiyaEgasi()
  if (m) await (await drizzle()).execute(sql`UPDATE "officers" SET "kabinet_ver" = COALESCE("kabinet_ver", 0) + 1 WHERE "id" = ${m.id}`)
  ;(await cookies()).delete(NOM)
}

/** Shu Telegram hisobidagi yetakchining hamma qurilmadagi sessiyalari yopiladi */
export const hammaSessiyaYop = async (chat: number): Promise<void> =>
  void (await (await drizzle()).execute(sql`UPDATE "officers" SET "kabinet_ver" = COALESCE("kabinet_ver", 0) + 1 WHERE "tg_chat_id" = ${chat}`))

/** Faqat shu qurilmada unutiladi: boshqa qurilmalardagi kabinet ochiq qoladi */
export const sessiyaUnut = async (): Promise<void> => void (await cookies()).delete(NOM)

/** Oxirgi 10 daqiqada kirilgan sessiya (parol yoki Telegram bilan). Muddat faqat imzosi tekshirilgan yetakchi cookie’sidan olinadi: shaxsiy kabinet orqali ochilgan bo‘lsa, joriy parol so‘raladi */
export async function sessiyaYangi(): Promise<boolean> {
  if (!(await yetakchiCookie())) return false
  const tugash = Number((await cookies()).get(NOM)?.value.split('.')[1])
  return tugash - KUN * 86_400 > Date.now() / 1000 - 600
}
