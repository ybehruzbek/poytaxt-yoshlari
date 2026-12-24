'use server'

import { headers } from 'next/headers'

import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { havolaOch, kodTekshir, type TasdiqJavob } from '@/lib/tgchat/tasdiq'

const KOP = 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.'

/** Tasdiqlashni boshlash: botning bir martalik havolasi */
export async function tgBoshlash(): Promise<{ token: string; url: string } | { xato: string }> {
  if (rateLimited(clientIp(await headers()), 'telegram')) return { xato: KOP }
  try {
    return await havolaOch()
  } catch (e) {
    logError('telegram-tasdiq', e)
    return { xato: 'Telegram bilan bog‘lanib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

export async function tgTekshirish(token: string, kod: string): Promise<TasdiqJavob> {
  if (typeof token !== 'string' || typeof kod !== 'string') return { ok: false, xato: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'telegram')) return { ok: false, xato: KOP }
  try {
    return await kodTekshir(token, kod.replace(/\D/g, ''))
  } catch (e) {
    logError('telegram-tasdiq', e)
    return { ok: false, xato: 'Kodni tekshirib bo‘lmadi. Iltimos, qayta urinib ko‘ring.' }
  }
}
