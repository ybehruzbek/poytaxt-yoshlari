import { APIError, type CollectionBeforeChangeHook } from 'payload'

import type { User } from '@/payload-types'

import { elonHuquqi, TASHKILOTNIKI } from './vakolat'

/**
 * Tashkilot materialidan chiqqan yozuvni (yangilik, fotoalbom, video) saytga chiqarish, o‘zgartirish va olish — vakolatli xodimga.
 * Qoida shu yerda: panel ham, REST ham, versiyani tiklash ham shundan o‘tadi. Server kodi (tasdiqlangan material) foydalanuvchisiz
 * yozadi. `qoralama` belgisini faqat panel qo‘yadi: qoralama saqlanganda saytdagi nusxa o‘zgarmaydi.
 */
export const tashkilotVakolati: CollectionBeforeChangeHook = ({ data, originalDoc, req, context }) => {
  if (!req.user || context?.qoralama === true || !originalDoc?.org || elonHuquqi(req.user as User)) return data
  // holatiga qaralmaydi: saytda turgan yangilikning oxirgi versiyasi qoralama bo‘lishi ham mumkin
  throw new APIError(TASHKILOTNIKI, 403, null, true)
}
/** Maydonni faqat server kodi yozadi */
export const faqatServer = { create: () => false, update: () => false }
