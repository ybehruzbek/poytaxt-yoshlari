import 'server-only'

import { getUser, telegramSessiya } from './auth'
import { qayd } from './jurnal'

export const QAYD_XATO = 'Kim ko‘rgani yozib qo‘yilmadi, shu sababli ma’lumot ochilmadi. Qayta urinib ko‘ring.'

/** Yopiq ma’lumotni kim ocha oladi: panelga brauzerda parol bilan kirgan administrator. Mumkin bo‘lmasa — sababi */
export async function maxfiyRuxsat(): Promise<string | null> {
  if ((await getUser())?.role !== 'admin') return 'Shaxsiy hujjatni faqat administrator ko‘radi.'
  return (await telegramSessiya()) ? 'Shaxsiy hujjatni ko‘rish uchun panelga brauzerda parol bilan kiring.' : null
}
/** Avval jurnalga yoziladi, ma’lumot shundan keyingina beriladi. Yozilmasa — false */
export const maxfiyQayd = (id: number, amal: string, sabab: string): Promise<boolean> => qayd('memberships', id, amal, sabab)
