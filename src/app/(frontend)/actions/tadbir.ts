'use server'

import { after } from 'next/server'

import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { davomatVaqti, idsi, javobBer, keldi, kimligi, mosmi, tadbirOl, tokenEgasi, yozuvi } from '@/lib/tadbir/baza'
import { shaxsiyOqi } from '@/lib/tadbir/kod'
import { navbatXabari, yozildiXabari } from '@/lib/tadbir/xabar'
import { telefonNorm } from '@/lib/telefon'
import { ilovaChati } from '@/lib/tgchat/ilova-sessiya'
import { db } from '@/lib/tgchat/yozish'
import type { TgChat } from '@/payload-types'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const satr = (x: unknown, n: number) => (typeof x === 'string' ? x.replace(/\s+/g, ' ').trim().slice(0, n) : '')

async function amal(f: (c: TgChat) => Promise<R>): Promise<R> {
  const id = (await kabinetChat())?.id ?? (await ilovaChati())
  const c = id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!c) return xato('Kabinetga qayta kiring.')
  if (rateLimited(c.chatId, 'tadbir')) return xato('Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
  try {
    return await f(c)
  } catch (e) {
    logError('tadbir', e)
    return xato('Amalni bajarib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.')
  }
}

/** “Boraman” yoki “Borolmayman”. A’zo bo‘lmagan odam ismi va joyini yozadi */
export async function tadbirJavob(id: number, boradi: boolean, m?: { ism?: string; joy?: string; tel?: string }): Promise<R> {
  return amal(async (c) => {
    const t = await tadbirOl(Number(id))
    const oldingi = t && (await yozuvi(t.id, c.id))
    if (!t || (!oldingi && !(await mosmi(t, c.id)))) return xato('Bu tadbirga faqat taklif qilinganlar yoziladi.')
    let kim = await kimligi(c.id)
    if (!kim && boradi && !oldingi?.name) {
      const [ism, joy, tel] = [satr(m?.ism, 120), satr(m?.joy, 160), c.phone || telefonNorm(satr(m?.tel, 30))]
      if (ism.split(' ').length < 2 || !/^[\p{L}‘’'ʻʼ -]+$/u.test(ism)) return xato('Familiya va ismingizni to‘liq yozing.')
      if (joy.length < 3) return xato('O‘qish yoki ish joyingizni yozing.')
      if (!tel) return xato('Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.')
      kim = { ism, joy, tel }
    }
    if (oldingi?.cameAt) {
      if (kim) await (await db()).update({ collection: 'meet-people', id: oldingi.id, data: { name: kim.ism, place: kim.joy, phone: kim.tel }, overrideAccess: true })
      return { ok: true, message: 'Saqlandi.' }
    }
    const j = await javobBer(t, c.id, boradi === true, kim)
    if (!j.ok) return xato(j.sabab === 'malumot' ? 'Familiya va ismingizni to‘liq yozing.' : 'Bu tadbirga ro‘yxat yopilgan.')
    if (j.holat === 'bormaydi') {
      if (oldingi?.status === 'boradi') after(() => navbatXabari(t))
      return { ok: true, message: 'Javobingiz uchun rahmat.' }
    }
    if (oldingi?.status !== j.holat) after(() => yozildiXabari(c.id, t, j.p))
    return { ok: true, message: j.holat === 'boradi' ? 'Siz ro‘yxatdasiz. Kutib qolamiz!' : 'Hozircha joylar to‘lgan, Siz navbatdasiz.' }
  })
}

export async function tadbirFikr(id: number, baho: number, fikr: string): Promise<R> {
  return amal(async (c) => {
    const p = await yozuvi(Number(id), c.id)
    if (!p?.cameAt) return xato('Tadbirni faqat qatnashganlar baholaydi.')
    if (![1, 2, 3, 4, 5].includes(baho)) return xato('Bahoni tanlang.')
    await (await db()).update({ collection: 'meet-people', id: p.id, data: { rating: baho, feedback: satr(fikr, 1000) }, overrideAccess: true })
    return { ok: true, message: 'Fikringiz uchun rahmat!' }
  })
}

export async function tadbirTaklifi(kelsin: boolean): Promise<R> {
  return amal(async (c) => {
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { tadbirYoq: kelsin !== true }, overrideAccess: true })
    return { ok: true, message: 'Saqlandi.' }
  })
}

/** Davomat: tashkilotchi belgilagan yordamchi qatnashchining shaxsiy kodini skanerlaydi */
export async function davomatSkaner(id: number, matn: string): Promise<R & { ism?: string; joy?: string; takror?: boolean }> {
  return amal(async (c) => {
    const t = await tadbirOl(Number(id))
    const men = t && (await yozuvi(t.id, c.id))
    if (!t || !men?.scanner) return xato('Sizda bu tadbirda davomat olish huquqi yo‘q.')
    if (t.status === 'bekor' || t.status === 'yakunlandi' || !davomatVaqti(t)) return xato('Hozir bu tadbirda davomat olinmayapti.')
    const p = await tokenEgasi(shaxsiyOqi(satr(matn, 60)) ?? '')
    if (!p || idsi(p.meet) !== t.id) return xato('Bu kod shu tadbirga tegishli emas.')
    const r = await keldi(p, 'qr', men.name ?? 'Yordamchi')
    return { ok: true, message: r.yangi ? 'Keldi deb belgilandi' : 'Avval belgilangan', ism: p.name ?? '', joy: p.place ?? '', takror: !r.yangi }
  })
}
