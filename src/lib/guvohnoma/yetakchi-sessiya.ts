import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { cookies } from 'next/headers'

import type { Officer } from '@/payload-types'

import { amaldagi, yetakchiById } from './rahbar'

/**
 * Yetakchi kabinetining sessiyasi (parol yoki Telegram tasdig‘idan keyin). Cookie’da guvohnoma kaliti emas, imzolangan yozuv turadi:
 * “yozuv raqami . muddati . imzo”. Imzo guvohnoma kaliti va parol xeshiga bog‘langan (parol yangilansa, eski sessiyalar yopiladi), har so‘rovda guvohnoma amaldaligi qayta tekshiriladi —
 * bekor qilingan yetakchi darhol chiqib ketadi.
 */
const NOM = 'yetakchi'
const KUN = 30
const imzo = (m: Officer, tugash: number) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`yetakchi:${m.id}:${tugash}:${m.certToken}:${m.kabinetHash ?? ''}`).digest('base64url')

export async function sessiyaOch(m: Officer): Promise<void> {
  if (!process.env.PAYLOAD_SECRET || !m.certToken) throw new Error('sessiya ochilmadi')
  const tugash = Math.floor(Date.now() / 1000) + KUN * 86_400
  ;(await cookies()).set(NOM, `${m.id}.${tugash}.${imzo(m, tugash)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: KUN * 86_400 })
}

export const sessiyaYop = async () => void (await cookies()).delete(NOM)

export async function sessiyaYetakchisi(): Promise<Officer | null> {
  const x = /^(\d{1,9})\.(\d{10})\.([\w-]{43})$/.exec((await cookies()).get(NOM)?.value ?? '')
  if (!x || !process.env.PAYLOAD_SECRET || Number(x[2]) * 1000 < Date.now()) return null
  const m = await yetakchiById(Number(x[1]))
  if (!m?.certToken || !amaldagi(m)) return null
  const k = imzo(m, Number(x[2]))
  return timingSafeEqual(Buffer.from(k), Buffer.from(x[3])) ? m : null
}

/** Oxirgi 10 daqiqada kirilgan sessiya (parol yoki Telegram bilan). Faqat sessiyaYetakchisi() tasdiqlagandan keyin ishonchli: muddat imzolangan. */
export async function sessiyaYangi(): Promise<boolean> {
  const tugash = Number((await cookies()).get(NOM)?.value.split('.')[1])
  return tugash - KUN * 86_400 > Date.now() / 1000 - 600
}
