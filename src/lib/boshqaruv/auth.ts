import 'server-only'

import { AsyncLocalStorage } from 'node:async_hooks'

import config from '@payload-config'
import { cookies, headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import type { User } from '@/payload-types'

import { botSessiyasi } from '@/collections/Users'

import type { Role } from './menu'

/**
 * Boşqaruv paneli foydalanuvçisi. Kiriş Payload'ning öz sessiyasi orqali (payload-token cookie):
 * eski /admin bilan bir xil hisob, bir xil ruxsatlar. Bitta söröv içida bir marta tekşiriladi.
 */
const sessiyaUser = cache(async (): Promise<(User & { role: Role }) | null> => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user || user.collection !== 'users') return null
  return user as User & { role: Role }
})

/**
 * Botdagi ish stoli: xodim Telegram hisobi bilan aniqlangan (tgchat/stol.ts), panel sessiyasi yo‘q. Shu funksiya ichida panel
 * amallari o‘sha xodim nomidan ishlaydi. Faqat server kodi chaqiradi, xodim har safar bazadan qayta o‘qiladi.
 */
const nomidan = new AsyncLocalStorage<User & { role: Role }>()
export const xodimNomidan = <T>(u: User, f: () => Promise<T>): Promise<T> => nomidan.run(u as User & { role: Role }, f)
export const botdan = () => !!nomidan.getStore()

export const getUser = async (): Promise<(User & { role: Role }) | null> => nomidan.getStore() ?? sessiyaUser()

/** Sessiya bot ichida (parolsiz) ochilganmi: bunday sessiyada foydalanuvchilar va hisob sozlamalari o‘zgarmaydi. Belgi serverda turadi */
export const telegramSessiya = async () => botSessiyasi(await getUser())

/** Kirish muddati tugashiga necha soniya qolgani (tokenning o‘zidan; haqiqiyligini getUser tekshiradi) */
export async function qolganVaqt(): Promise<number> {
  try {
    const t = (await cookies()).get(`${(await getPayload({ config })).config.cookiePrefix}-token`)?.value
    const { exp } = JSON.parse(Buffer.from(t!.split('.')[1], 'base64url').toString()) as { exp: number }
    return Math.max(0, Math.round(exp - Date.now() / 1000))
  } catch {
    return 0
  }
}

/** Kirmagan foydalanuvçini kiriş sahifasiga qaytaradi */
export async function requireUser() {
  const user = await getUser()
  if (!user) redirect('/boshqaruv/kirish')
  return user
}

export const getPayloadClient = () => getPayload({ config })
