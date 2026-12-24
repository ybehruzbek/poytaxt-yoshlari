import 'server-only'

import sharp from 'sharp'

import { FAYLLAR } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'

import { botYoqilgan } from './api'
import { db, faylYubor, matnYubor } from './yozish'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Guvohnomani a’zoning Telegramiga yuboradi: rasm va shaxsiy havola, ikki xil PDF, stori rasmi. Xato bo‘lsa, ariza buzilmaydi. */
export async function guvohnomaYubor(id: number, kirish: string): Promise<boolean> {
  if (!botYoqilgan()) return false
  try {
    const m = await (await db()).findByID({ collection: 'memberships', id, depth: 1, overrideAccess: true })
    const chat = m.tgChat && typeof m.tgChat === 'object' ? m.tgChat : null
    // bekor qilingan guvohnoma saytdagi kabi botdan ham berilmaydi
    if (!chat || chat.blocked || !m.certNo || guvohnomaHolati(m, bugunSana()) === 'bekor') return false
    const chiz = (n: string) => navbatda(() => FAYLLAR[n].chiz(m))
    const rasm = await chiz('old.webp')
    await faylYubor(
      chat,
      { data: await navbatda(() => sharp(rasm).jpeg({ quality: 92 }).toBuffer()), nom: `guvohnoma-${m.certNo}.jpg`, tur: 'image/jpeg', rasm: true },
      `${kirish}\n\nGuvohnoma raqami: ${m.certNo}\nGuvohnoma sahifangiz: ${SITE}/uz/guvohnoma/${m.certToken}\n\nHavola shaxsiy, uni boshqalarga bermang.`,
    )
    await faylYubor(chat, { data: await chiz('guvohnoma.pdf'), nom: `guvohnoma-${m.certNo}.pdf`, tur: 'application/pdf' }, 'Karta printeri yoki bosmaxona uchun PDF: 85,6 × 54 mm.')
    await faylYubor(chat, { data: await chiz('guvohnoma-a4.pdf'), nom: `guvohnoma-${m.certNo}-A4.pdf`, tur: 'application/pdf' }, 'Oddiy printer uchun A4 varaq. 100% o‘lchamda chop eting, belgilar bo‘yicha qirqib, o‘rtasidan buking.')
    await faylYubor(chat, { data: await chiz('stori.jpg'), nom: `stori-${m.certNo}.jpg`, tur: 'image/jpeg' }, 'Stori uchun rasm. Unda tug‘ilgan sanangiz va guvohnoma raqamingiz ko‘rinadi.')
    return true
  } catch (e) {
    logError('telegram-guvohnoma', e)
    return false
  }
}

/** Ariza yoki murojaat egasiga qisqa xabar (masalan, murojaat qabul qilindi) */
export async function xabarBer(chatId: number, matn: string): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const c = await (await db()).findByID({ collection: 'tg-chats', id: chatId, depth: 0, overrideAccess: true })
    if (!c.blocked) await matnYubor(c, matn)
  } catch (e) {
    logError('telegram-xabar', e)
  }
}
