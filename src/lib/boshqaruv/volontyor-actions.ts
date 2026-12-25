'use server'

import { revalidatePath } from 'next/cache'

import { logError } from '@/lib/log-error'
import { guruhKodi } from '@/lib/tgchat/guruh'
import { volontyorgaXabar } from '@/lib/tgchat/volontyor'

import { getUser } from './auth'
import { isId } from './guard'

/** Volontyorlar guruhini ulash uchun bir martalik havola: faqat administrator */
export async function guruhUlash(): Promise<{ ok: true; url: string; kod: string } | { ok: false; message: string }> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: 'Guruhni faqat administrator ulaydi.' }
  try {
    return { ok: true, ...(await guruhKodi()) }
  } catch (e) {
    logError('telegram-guruh', e)
    return { ok: false, message: 'Telegram bot bilan bog‘lanib bo‘lmadi.' }
  }
}

/** Qabul xabarini (guruh havolasi bilan) yuborish yoki qayta yuborish */
export async function volontyorXabari(id: number): Promise<{ ok: boolean; message: string }> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const r = await volontyorgaXabar(id, true)
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  return r
}
