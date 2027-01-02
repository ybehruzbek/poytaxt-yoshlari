'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { logError } from '@/lib/log-error'
import { SOAT_DAN } from '@/lib/tabrik/tugilgan/umumiy'
import { kunduzi, tugilganOchirish, tugilganQayta, tugilganSinovi, tugilganTarqat, tugilganYoqish } from '@/lib/tabrik/tugilgan/yubor'
import { botYoqilgan } from '@/lib/tgchat/api'

import { getUser, telegramSessiya } from './auth'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const YOL = '/boshqaruv/tugilgan-kun'

/** Sakkizta namuna administratorning o‘z Telegramiga boradi */
export async function tugilganSina(): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (!botYoqilgan()) return xato('Telegram bot ulanmagan.')
  if (!user.tgId) return xato('Avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.')
  try {
    return { ok: true, message: `${await tugilganSinovi(user.tgId)} ta namuna Telegramingizga yuborildi.` }
  } catch (e) {
    logError('tugilgan-sinov', e)
    return xato('Yuborib bo‘lmadi. Botda /start bosganingizni tekshirib, qayta urinib ko‘ring.')
  }
}

/** Ommaviy yuborish: faqat parol bilan kirgan administrator */
async function ruxsat() {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (await telegramSessiya()) return xato('Ommaviy yuborish uchun panelga brauzerda parol bilan kiring.')
  if (!botYoqilgan()) return xato('Telegram bot ulanmagan.')
  return user
}

/** Har kungi yuborishni yoqish: shu paytdan boshlab tabriklar o‘zi boradi */
export async function tugilganYoq(): Promise<R> {
  const user = await ruxsat()
  if ('ok' in user) return user
  await tugilganYoqish(user.name)
  after(() => tugilganTarqat())
  revalidatePath(YOL)
  return { ok: true, message: kunduzi() ? 'Yoqildi. Bugungi tabriklar yuborilmoqda, keyin har kuni o‘zi boradi.' : `Yoqildi. Tabriklar ertalab soat ${SOAT_DAN}:00 dan boshlab o‘zi boradi.` }
}

export async function tugilganToxta(): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  await tugilganOchirish()
  revalidatePath(YOL)
  return { ok: true, message: 'To‘xtatildi: tug‘ilgan kun tabrigi endi hech kimga bormaydi. Keyin yana yoqish mumkin.' }
}

export async function tugilganQaytaYubor(): Promise<R> {
  const user = await ruxsat()
  if ('ok' in user) return user
  const n = await tugilganQayta()
  if (!n) return xato('Qayta yuboriladigan odam yo‘q.')
  after(() => tugilganTarqat())
  revalidatePath(YOL)
  return { ok: true, message: `${n} kishi navbatga qaytarildi.` }
}
