import 'server-only'

import { raqamOl } from '@/lib/guvohnoma/lavozim'
import type { TgChat } from '@/payload-types'

import { SAVOLLAR, xodimdami } from './savol'
import { turi } from './oz-javob-turi'
import { arizaTugmasi, azomi, kutayotgan, raqamSora } from './tasdiq'
import { vaqtincha } from './api'
import { matnYubor, yoz, yozuvOchir } from './yozish'

const XODIMGA = { text: 'Xodimga yozish', callback_data: 'f:x' }

/**
 * Saytga yoziladigan kod yoki telefon raqami botga yozilgan, yoki xabar faqat minnatdorlik: xodim navbatiga tushmaydi.
 * Bot nima qilishni o‘zi tushuntiradi. Odam xodim bilan yozishayotgan bo‘lsa, aralashmaydi: xodim raqamni o‘zi so‘ragan bo‘lishi mumkin.
 */
export async function ozJavob(chat: TgChat, matn: string, key: string): Promise<boolean> {
  const t = turi(matn)
  if (!t || (t === 'raqam' && raqamOl(matn))) return false
  const yozildi = () => yoz(chat.id, { dir: 'in', text: matn, key, botda: true })
  if (t === 'rahmat') return chat.kutAt ? false : (await yozildi(), true)
  if (await xodimdami(chat)) return false
  // Telegram xabarni qayta yuborsa, ikkinchi javob ketmaydi
  if (!(await yozildi())) return true
  try {
    return await javobi(chat, t)
  } catch (e) {
    if (vaqtincha(e)) await yozuvOchir(key)
    throw e
  }
}

async function javobi(chat: TgChat, t: Exclude<ReturnType<typeof turi>, null | 'rahmat'>): Promise<boolean> {
  const havola = await kutayotgan(chat.id)
  if (!chat.phone) {
    await raqamSora(chat, t === 'raqam' ? 'Raqamni yozish shart emas, uni Telegramning o‘zi yuboradi.' : 'Avval telefon raqamingizni tasdiqlang.', havola ? undefined : 'Shundan so‘ng ariza sahifasi ochiladi.')
    return true
  }
  const shakl = havola?.sahifa ?? ((await azomi(chat.id)) ? null : 'azo')
  const bosh = t === 'kod' ? 'Bu kod botga emas, saytdagi ochiq sahifaga kiritiladi.' : 'Telefon raqamingiz Telegram hisobingizdan olingan, uni yozish shart emas.'
  await matnYubor(
    chat,
    shakl ? `${bosh}\n\nSahifa yopilib qolgan bo‘lsa, pastdagi tugmani bosing: ariza tasdiqlangan holda ochiladi, kod so‘ralmaydi. Tugma 1 soat amal qiladi, uni boshqalarga yubormang.` : `${bosh}\n\nSavolingiz bo‘lsa, uni so‘z bilan yozing yoki ro‘yxatdan tanlang.`,
    undefined,
    [...(shakl ? [await arizaTugmasi(chat, shakl)] : [SAVOLLAR]), XODIMGA],
  )
  return true
}
