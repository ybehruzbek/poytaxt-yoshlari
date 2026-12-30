'use server'

import { headers } from 'next/headers'

import { muallifByChat, yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi, sessiyaOch, sessiyaUnut } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetBormi } from '@/lib/kabinet/malumot'
import { kabinetChat, kabinetOch, kabinetYop } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { ilovaChati, ilovaUnut, ilovaYoz } from '@/lib/tgchat/ilova-sessiya'
import { imzoEgasi, initTekshir } from '@/lib/tgchat/panel'
import { isShakl } from '@/lib/tgchat/sahifa'
import { ilovaKaliti } from '@/lib/tgchat/tasdiq'
import { idsi } from '@/lib/tadbir/baza'
import { db } from '@/lib/tgchat/yozish'
import { isTil } from '@/lib/til/til'
import { tilYoz } from '@/lib/til/til-server'

export type Ilova = { ok: boolean; kabinet: boolean; yetakchi: boolean; message: string }
const YOQ = (message: string): Ilova => ({ ok: false, kabinet: false, yetakchi: false, message })
const cheklov = async () => rateLimited(clientIp(await headers()), 'telegram')

/**
 * Sayt Telegram ichida ochildi: imzo bir marta tekshiriladi va shu hisobga tegishli hamma narsa birga ochiladi — shaxsiy kabinet,
 * yetakchi kabineti va ariza shakllaridagi tasdiq. Telefonda oldin boshqa hisob ochilgan bo‘lsa, uning kabinetlari yopiladi.
 */
export async function ilovaKirish(init: string): Promise<Ilova> {
  if (typeof init !== 'string') return YOQ('Noto‘g‘ri so‘rov.')
  if (await cheklov()) return YOQ('Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
  try {
    const tgId = await initTekshir(init)
    if (!tgId) {
      // sahifa yangilandi: imzo ishlatilgan, lekin shu odam allaqachon tanilgan. Yangi huquq berilmaydi, bori saqlanadi
      const egasi = imzoEgasi(init)
      const id = egasi && (await ilovaChati())
      const c = id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
      if (c && c.chatId === egasi?.id) return { ok: true, kabinet: (await kabinetChat())?.id === c.id, yetakchi: idsi((await sessiyaEgasi())?.tgChat) === c.id, message: '' }
      await ilovaUnut() // kim ochgani aniqlanmadi: oldingi hisobning tasdig‘i arizaga bog‘lanib qolmasin
      return YOQ('Kirish muddati tugagan. Oynani yoping va botdagi tugmani qayta bosing.')
    }
    const c = (await (await db()).find({ collection: 'tg-chats', where: { chatId: { equals: tgId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    const oldingi = await kabinetChat()
    if (oldingi && oldingi.id !== c?.id) await kabinetYop()
    const y = c && ((await yetakchiByChat(c.id)) ?? (await muallifByChat(c.id)))
    if (y) await sessiyaOch(y)
    else await sessiyaUnut()
    if (!c) {
      await ilovaUnut()
      return YOQ('Avval botda “Start” tugmasini bosing.')
    }
    await ilovaYoz(c.id)
    if (isTil(c.til)) await tilYoz(c.til)
    const kabinet = await kabinetBormi(c.id)
    if (kabinet) await kabinetOch(c.id)
    return { ok: true, kabinet, yetakchi: !!y, message: '' }
  } catch (e) {
    logError('ilova-kirish', e)
    return YOQ('Kirib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.')
  }
}

/** Ariza shaklidagi Telegram tasdig‘i kodsiz beriladi. Telefon raqami hali ma’lum bo‘lmasa — `raqam`: uni Telegramning o‘zi so‘raydi */
export async function ilovaTasdiq(shakl: string): Promise<{ token: string; kim: string } | { raqam: true } | { xato: string }> {
  if (!isShakl(shakl)) return { xato: 'Noto‘g‘ri so‘rov.' } // shaklsiz kalit kabinetni ham ochadi, u bu yo‘l bilan berilmaydi
  if (await cheklov()) return { xato: 'Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
  try {
    const id = await ilovaChati()
    const c = id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!c) return { xato: 'Oynani yoping va botdagi tugmani qayta bosing.' }
    return c.phone ? await ilovaKaliti(c, shakl) : { raqam: true }
  } catch (e) {
    logError('ilova-tasdiq', e)
    return { xato: 'Hisobingizni tekshirib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}
