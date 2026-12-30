'use server'

import { headers } from 'next/headers'

import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { type Obuna, obunaHolati, type ObunaTuri } from '@/lib/tgchat/obuna'
import { isShakl } from '@/lib/tgchat/sahifa'
import { havolaOch, kalitHolati, kodTekshir, tasdiqlangan, type TasdiqJavob } from '@/lib/tgchat/tasdiq'

const KOP = 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.'

/** Tasdiqlashni boshlash: botning bir martalik havolasi */
export async function tgBoshlash(shakl?: string): Promise<{ token: string; url: string } | { xato: string }> {
  if (rateLimited(clientIp(await headers()), 'telegram')) return { xato: KOP }
  try {
    return await havolaOch(isShakl(shakl) ? shakl : undefined)
  } catch (e) {
    logError('telegram-tasdiq', e)
    return { xato: 'Telegram bilan bog‘lanib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Tasdiqlangan hisob kanalga obuna bo‘lganmi (ariza va murojaatlarda). Yakuniy tekshiruv shakl yuborilganda ham bajariladi. */
export async function tgObuna(token: string, tur: ObunaTuri = 'ariza'): Promise<Obuna | { xato: string }> {
  if (typeof token !== 'string' || (tur !== 'ariza' && tur !== 'murojaat')) return { xato: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'telegram')) return { xato: KOP }
  try {
    const t = await tasdiqlangan(token, true)
    return t ? await obunaHolati(t.chat, tur) : { xato: 'Tasdiqlash muddati tugagan. Iltimos, qaytadan boshlang.' }
  } catch (e) {
    logError('telegram-obuna', e)
    return { shart: false }
  }
}

/** Saqlab qo‘yilgan yoki botdagi tugma orqali kelgan kalit hali yaroqlimi */
export async function tgHolat(token: string): Promise<{ kim: string; tel: string } | { ochiq: true } | { xato: string }> {
  if (typeof token !== 'string' || rateLimited(clientIp(await headers()), 'telegram')) return { xato: KOP }
  try {
    return (await kalitHolati(token)) ?? { xato: 'Tugmaning muddati tugagan yoki u ishlatilgan. Hisobingizni shu yerda qaytadan tasdiqlang.' }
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
