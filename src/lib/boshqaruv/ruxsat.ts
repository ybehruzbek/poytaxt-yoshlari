import 'server-only'

import { getUser, telegramSessiya } from './auth'
import { KIRISH_TUGADI } from './matnlar'

/** Amal rad etilganda sababi: kirish muddati tugagani bilan huquq yetmasligi bir xil xabar bermaydi */
export const ruxsatYoq = async (matn = 'Bu amal uchun ruxsat yo‘q.'): Promise<string> => ((await getUser()) ? matn : KIRISH_TUGADI)

export const PAROL_KERAK = 'Bu amal uchun panelga brauzerda parol bilan kiring: Telegram orqali ochilgan panelda u bajarilmaydi.'
/** Qaytarib bo‘lmaydigan va ommaviy amallar (o‘chirish, to‘liq ro‘yxat yuklash, hammaga xabar): faqat parol bilan kirilganda */
export const parolsiz = async (): Promise<string | null> => ((await telegramSessiya()) ? PAROL_KERAK : null)
/** Fayl yuklab beradigan manzillar uchun shu rad javobi */
export const parolsizJavob = async (): Promise<Response | null> => ((await telegramSessiya()) ? new Response(PAROL_KERAK, { status: 403, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } }) : null)
