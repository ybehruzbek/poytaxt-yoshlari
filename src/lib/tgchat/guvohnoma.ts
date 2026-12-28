import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import sharp from 'sharp'

import { FAYLLAR } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import type { Hujjat } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { getSocials } from '@/lib/socials-server'

import { botYoqilgan, tg } from './api'
import { bosqichXabari } from './bosqich'
import { storiBelgisi, storiIzohi, TARMOQ_XABARI, tarmoqTugmalari, type Tugma } from './stori'
import { db, faylYubor, matnYubor } from './yozish'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** Guvohnomani egasining Telegramiga yuboradi: rasm va shaxsiy havola, ikki xil PDF, stori rasmi; yangi a’zoga ijtimoiy tarmoqlar ham. Xato bo‘lsa, ariza buzilmaydi. */
export async function guvohnomaYubor(id: number, kirish: string, tur: Hujjat['tur'] = 'azo', yangiAzo = false): Promise<boolean> {
  if (!botYoqilgan()) return false
  try {
    const o = { id, depth: 1, overrideAccess: true } as const
    const h: Hujjat = tur === 'azo' ? { tur, m: await (await db()).findByID({ collection: 'memberships', ...o }) } : tur === 'volontyor' ? { tur, m: await (await db()).findByID({ collection: 'volunteers', ...o }) } : { tur, m: await (await db()).findByID({ collection: 'officers', ...o }) }
    const m = h.m
    const chat = m.tgChat && typeof m.tgChat === 'object' ? m.tgChat : null
    // bekor qilingan guvohnoma saytdagi kabi botdan ham berilmaydi
    if (!chat || chat.blocked || !m.certNo || guvohnomaHolati(m, bugunSana()) === 'bekor') return false
    const chiz = (n: string) => navbatda(() => FAYLLAR[n].chiz(h))
    const rasm = await chiz('old.webp')
    await faylYubor(
      chat,
      { data: await navbatda(() => sharp(rasm).jpeg({ quality: 92 }).toBuffer()), nom: `guvohnoma-${m.certNo}.jpg`, tur: 'image/jpeg', rasm: true },
      `${kirish}\n\nGuvohnoma raqami: ${m.certNo}\nGuvohnoma sahifangiz: ${SITE}/uz/guvohnoma/${m.certToken}\n\nHavola shaxsiy, uni boshqalarga bermang.`,
    )
    await faylYubor(chat, { data: await chiz('guvohnoma.pdf'), nom: `guvohnoma-${m.certNo}.pdf`, tur: 'application/pdf' }, 'Karta printeri yoki bosmaxona uchun PDF: 85,6 × 54 mm.')
    await faylYubor(chat, { data: await chiz('guvohnoma-a4.pdf'), nom: `guvohnoma-${m.certNo}-A4.pdf`, tur: 'application/pdf' }, 'Oddiy printer uchun A4 varaq. 100% o‘lchamda chop eting, belgilar bo‘yicha qirqib, o‘rtasidan buking.')
    const izoh = storiIzohi(tur)
    await faylYubor(chat, { data: await chiz('stori.jpg'), nom: `stories-${m.certNo}.jpg`, tur: 'image/jpeg', belgi: storiBelgisi(izoh) }, izoh)
    if (yangiAzo) {
      const tugmalar = tarmoqTugmalari(await getSocials())
      if (tugmalar.length) await matnYubor(chat, TARMOQ_XABARI, undefined, tugmalar)
      await bosqichXabari(chat)
    }
    return true
  } catch (e) {
    logError('telegram-guvohnoma', e)
    return false
  }
}

/** Ariza yoki murojaat egasiga qisqa xabar (masalan, murojaat qabul qilindi) */
export async function xabarBer(chatId: number, matn: string, tugmalar: Tugma[] = []): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const c = await (await db()).findByID({ collection: 'tg-chats', id: chatId, depth: 0, overrideAccess: true })
    if (!c.blocked) await matnYubor(c, matn, undefined, tugmalar)
  } catch (e) {
    logError('telegram-xabar', e)
  }
}

const BEKOR_RASM = path.join(process.cwd(), 'src/lib/guvohnoma/shablon/bekor.jpg')
/**
 * Bekor qilingan guvohnoma egasining suhbatidan olib tashlanadi: karta, PDF’lar va stori rasmi. Telegram 48 soatdan eski
 * xabarni o‘chirishga ruxsat bermaydi — uning o‘rniga “Guvohnoma bekor qilingan” rasmi qo‘yiladi. Ma’lumoti to‘g‘rilanganda
 * (“yangilandi”) raqam amalda qoladi: eski nusxaning izohiga yangisi yuborilgani yoziladi.
 */
export async function guvohnomaOchir(chatId: number, raqam: string, sabab: 'bekor' | 'yangilandi' = 'bekor'): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const payload = await db()
    const chat = await payload.findByID({ collection: 'tg-chats', id: chatId, depth: 0, overrideAccess: true })
    const nomlar = [`guvohnoma-${raqam}.jpg`, `guvohnoma-${raqam}.pdf`, `guvohnoma-${raqam}-A4.pdf`, `stories-${raqam}.jpg`]
    const r = await payload.find({ collection: 'tg-messages', where: { and: [{ chat: { equals: chatId } }, { dir: { equals: 'out' } }, { fileName: { in: nomlar } }] }, limit: 100, depth: 0, pagination: false, overrideAccess: true })
    for (const x of r.docs) {
      const mid = Number(x.key?.split(':').at(-1))
      if (!mid) continue
      const ochdi = await tg('deleteMessage', { chat_id: chat.chatId, message_id: mid }).then(() => true, () => false)
      if (!ochdi && sabab === 'yangilandi') {
        await tg('editMessageCaption', { chat_id: chat.chatId, message_id: mid, caption: 'Eski nusxa. Ma’lumotlar to‘g‘rilangan, yangi guvohnoma quyida yuborilgan.' }).catch(() => null)
        continue
      }
      if (!ochdi) {
        const fd = new FormData()
        fd.set('chat_id', chat.chatId)
        fd.set('message_id', String(mid))
        fd.set('media', JSON.stringify({ type: x.fileKind === 'rasm' ? 'photo' : 'document', media: 'attach://bekor', caption: `${raqam}-raqamli guvohnoma bekor qilingan.` }))
        fd.set('bekor', new Blob([new Uint8Array(await readFile(BEKOR_RASM))], { type: 'image/jpeg' }), 'bekor-qilingan.jpg')
        // odam xabarni o‘zi o‘chirgan bo‘lishi mumkin: qolganlari davom etadi
        if (!(await tg('editMessageMedia', fd).then(() => true, () => false))) continue
      }
      await payload.update({ collection: 'tg-messages', id: x.id, data: { fileId: null, fileName: null, fileKind: null, text: sabab === 'bekor' ? `${raqam}-raqamli guvohnoma bekor qilingani uchun suhbatdan olib tashlandi.` : `${raqam}-raqamli guvohnomaning eski nusxasi suhbatdan olib tashlandi.` }, overrideAccess: true })
    }
  } catch (e) {
    logError('telegram-guvohnoma', e)
  }
}
