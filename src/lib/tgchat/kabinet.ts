import 'server-only'

import { randomBytes } from 'node:crypto'

import { kabinetBormi } from '@/lib/kabinet/malumot'
import { SITE } from '@/lib/seo'
import type { TgChat } from '@/payload-types'

import { db, matnYubor } from './yozish'

export const KABINET_BUYRUQ = /^\/kabinet(?:@\w+)?\s*$|^(?:mening )?kabinetim$/i

/** “Kabinetim”: bir martalik kirish tugmasi. Kalit manzilning # qismida: serverga va jurnallarga tushmaydi, kabinet faqat odam tugmani bosganda ochiladi */
export async function kabinetXabari(chat: TgChat): Promise<void> {
  if (!(await kabinetBormi(chat.id))) {
    await matnYubor(chat, 'Bu Telegram hisobi bilan hali ariza berilmagan. Shaxsiy kabinet a’zo yoki volontyor bo‘lgandan keyin ochiladi.', undefined, [{ text: 'A’zo bo‘lish', url: `${SITE}/uz/boglanish/azo-bolish` }])
    return
  }
  const token = randomBytes(24).toString('base64url')
  await (await db()).create({ collection: 'tg-links', data: { token, chat: chat.id, verifiedAt: new Date().toISOString() }, overrideAccess: true })
  await matnYubor(chat, 'Shaxsiy kabinetingizga kirish uchun pastdagi tugmani bosing. Tugma bir marta ishlaydi va 1 soat amal qiladi. Uni boshqalarga yubormang.', undefined, [{ text: 'Kabinetga kirish', url: `${SITE}/uz/kabinet#kir=${token}` }])
}
