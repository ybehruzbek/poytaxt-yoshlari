'use server'

import { type IsmRu, ismTekshir, ismYozuvi } from '@/lib/guvohnoma/ism-ru'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { db } from '@/lib/tgchat/yozish'

/** Guvohnomaning ruscha ko‘rinishidagi ismni egasi tasdiqlaydi */
export async function ismRuSaqla(x: IsmRu): Promise<{ ok: boolean; message: string }> {
  const c = await kabinetChat()
  if (!c) return { ok: false, message: 'Kabinetga qayta kiring.' }
  if (rateLimited(c.chatId, 'telegram')) return { ok: false, message: 'Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
  try {
    const { amal } = await kabinetMalumot(c)
    const m = amal.azo ?? amal.rahbar ?? amal.vol
    if (!m) return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
    const t = ismTekshir(m, x && typeof x === 'object' ? x : { f: '', i: '', o: '' })
    if (!t) return { ok: false, message: 'Kirillcha ism guvohnomadagi ismga mos kelmadi. Hujjatingizda boshqacha yozilgan bo‘lsa, Kengashga yozing.' }
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { ismRu: ismYozuvi(m, t) }, overrideAccess: true })
    return { ok: true, message: 'Saqlandi. Ism guvohnomaning ruscha ko‘rinishiga qo‘shildi.' }
  } catch (e) {
    logError('ism-ru', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
