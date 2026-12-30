import 'server-only'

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
export const getUser = cache(async (): Promise<(User & { role: Role }) | null> => {
  const payload = await getPayload({ config })
  const { user } = await payload.auth({ headers: await headers() })
  if (!user || user.collection !== 'users') return null
  return user as User & { role: Role }
})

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
