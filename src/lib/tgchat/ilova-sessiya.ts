import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { cookies } from 'next/headers'

import { db } from './yozish'

/**
 * Sayt Telegram ichida ochilganda odam bir marta taniladi (imzo tekshiriladi) va bu bir soat eslab qolinadi: ariza shakllarida kod
 * so‘ralmaydi, a’zo bo‘lgach kabineti shu oynada ochiladi (api/kabinet/ilova).
 */
const NOM = 'tg_ilova'
const SONIYA = 3600
// kabinet versiyasiga bog‘langan: “Hamma qurilmalardan chiqish” bu tasdiqni ham bekor qiladi
const imzo = async (id: number, tugash: number) => {
  const c = await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })
  return createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`tg-ilova:${id}:${tugash}:${c?.kabinetVer ?? 0}:${c?.kabinetHash ?? ''}`).digest('base64url')
}

export async function ilovaYoz(id: number): Promise<void> {
  if (!process.env.PAYLOAD_SECRET) throw new Error('sessiya ochilmadi')
  const tugash = Math.floor(Date.now() / 1000) + SONIYA
  ;(await cookies()).set(NOM, `${id}.${tugash}.${await imzo(id, tugash)}`, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: SONIYA })
}

/** Telegram ichida tanilgan hisob (tg-chats raqami); tanilmagan yoki muddati o‘tgan bo‘lsa — null */
export async function ilovaChati(): Promise<number | null> {
  const x = /^(\d{1,9})\.(\d{10})\.([\w-]{43})$/.exec((await cookies()).get(NOM)?.value ?? '')
  if (!x || !process.env.PAYLOAD_SECRET || Number(x[2]) * 1000 < Date.now()) return null
  return timingSafeEqual(Buffer.from(await imzo(Number(x[1]), Number(x[2]))), Buffer.from(x[3])) ? Number(x[1]) : null
}

export const ilovaUnut = async (): Promise<void> => void (await cookies()).delete(NOM)
