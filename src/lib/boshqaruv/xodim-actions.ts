'use server'

import { revalidatePath } from 'next/cache'

import { logError } from '@/lib/log-error'
import { bolimYoq, xodimKodi, xodimSinov, xodimUz } from '@/lib/tgchat/xodim'
import { isBolim } from '@/lib/tgchat/xodim-matn'

import { getUser } from './auth'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const ruxsat = async () => ({ ok: false as const, message: await ruxsatYoq('Bu amal faqat administratorga ruxsat etilgan.') })
const admin = async () => (await getUser())?.role === 'admin'

async function bajar(f: () => Promise<unknown>, message: string): Promise<R> {
  if (!(await admin())) return ruxsat()
  try {
    await f()
    revalidatePath('/boshqaruv/telegram-guruh')
    return { ok: true, message }
  } catch (e) {
    logError('telegram-xodim', e)
    return { ok: false, message: 'Telegram bilan bog‘lanib bo‘lmadi. Guruh va bot huquqlarini tekshiring.' }
  }
}

/** Xodimlar guruhini ulash uchun bir martalik havola */
export async function xodimUlash(): Promise<{ ok: true; url: string; kod: string } | { ok: false; message: string }> {
  if (!(await admin())) return ruxsat()
  try {
    return { ok: true, ...(await xodimKodi()) }
  } catch (e) {
    logError('telegram-xodim', e)
    return { ok: false, message: 'Telegram bot bilan bog‘lanib bo‘lmadi.' }
  }
}
export const xodimBolim = async (k: string, yoniq: boolean): Promise<R> => (isBolim(k) && typeof yoniq === 'boolean' ? bajar(() => bolimYoq(k, !yoniq), yoniq ? 'Xabarlar yoqildi' : 'Xabarlar o‘chirildi') : { ok: false, message: 'Noto‘g‘ri so‘rov.' })
export const xodimSinovi = async (): Promise<R> => bajar(xodimSinov, 'Sinov xabari guruhga yuborildi')
export const xodimUzish = async (): Promise<R> => bajar(xodimUz, 'Guruh uzildi: unga boshqa xabar bormaydi')
