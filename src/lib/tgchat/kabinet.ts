import 'server-only'

import { randomBytes } from 'node:crypto'

import { kabinetBormi } from '@/lib/kabinet/malumot'
import { SITE } from '@/lib/seo'
import type { TgChat } from '@/payload-types'

import { db, matnYubor } from './yozish'

export const KABINET_BUYRUQ = /^\/kabinet(?:@\w+)?\s*$|^(?:mening )?kabinetim$/i

/** “Kabinetim”: Telegram ichida ochiladigan kabinet va brauzer uchun bir martalik kirish tugmasi. Kalit manzilning # qismida: serverga va jurnallarga tushmaydi, kabinet faqat odam tugmani bosganda ochiladi */
export async function kabinetXabari(chat: TgChat): Promise<void> {
  if (!(await kabinetBormi(chat.id))) {
    await matnYubor(chat, 'Bu Telegram hisobi bilan hali ariza berilmagan. Shaxsiy kabinet a’zo yoki volontyor bo‘lgandan keyin ochiladi.', undefined, [{ text: 'A’zo bo‘lish', callback_data: 'f:a' }])
    return
  }
  return kirishXabari(chat, '/uz/kabinet', 'Kabinetni ochish', 'Shaxsiy kabinetingiz')
}

/** Botga “tuzilma” havolasi bilan kirgan odam: talabalar tuzilmasini ro‘yxatdan o‘tkazish shakli darhol ochiladi, Ittifoq a’zosi bo‘lish shart emas */
export async function tuzilmaBoshla(chat: TgChat): Promise<void> {
  await (await db()).update({ collection: 'tg-chats', id: chat.id, data: { tuzilma: true }, overrideAccess: true })
  return kirishXabari(chat, '/uz/kabinet/tuzilmam', 'Tuzilmani ro‘yxatdan o‘tkazish', 'Talabalar tuzilmasini ro‘yxatdan o‘tkazish shakli')
}

async function kirishXabari(chat: TgChat, yol: string, tugma: string, nima: string): Promise<void> {
  const token = randomBytes(24).toString('base64url')
  await (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, verifiedAt: new Date().toISOString() }, overrideAccess: true })
  const url = `${SITE}${yol}`
  const brauzer = { text: 'Brauzerda ochish', url: `${url}#kir=${token}`, tashqi: true }
  // Telegram ichida parolsiz ochiladi; brauzer tugmasi Telegram Web va kompyuter uchun
  if (url.startsWith('https://'))
    return matnYubor(chat, `${nima} shu yerning o‘zida ochiladi: “${tugma}” tugmasini bosing, parol so‘ralmaydi.\n\n“Brauzerda ochish” tugmasi bir marta ishlaydi va 1 soat amal qiladi. Uni boshqalarga yubormang.`, undefined, [{ text: tugma, web_app: { url } }, brauzer])
  await matnYubor(chat, `${nima} uchun pastdagi tugmani bosing. Tugma bir marta ishlaydi va 1 soat amal qiladi. Uni boshqalarga yubormang.`, undefined, [{ ...brauzer, text: tugma }])
}
