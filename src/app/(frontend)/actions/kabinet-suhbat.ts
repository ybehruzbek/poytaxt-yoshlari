'use server'

import { randomUUID } from 'node:crypto'

import { APPEAL_TYPES } from '@/collections/Appeals'
import { type Fayl, faylQabul } from '@/lib/fayl-qabul'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { yetakchiJufti, yetakchiSuhbati } from '@/lib/kabinet/suhbat'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { TgXato } from '@/lib/tgchat/api'
import { db, yoz } from '@/lib/tgchat/yozish'
import { azoByChat, odamByChat } from '@/lib/yetakchi/azolar'
import { azoYozdi, botdan, MATN_MAX, type Mavzu, murojaatOch, oluvchi, yozishmaOch } from '@/lib/yetakchi/suhbat'
import type { TgChat } from '@/payload-types'

type R = { ok: boolean; message: string; id?: number }
const xato = (message: string): R => ({ ok: false, message })
const satr = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '')

/** Bot bilan bir xil chegara: bir odam qayerdan yozishidan qat’i nazar, xabarlari birga sanaladi */
async function amal(f: (c: TgChat) => Promise<R>): Promise<R> {
  const c = await kabinetChat()
  if (!c) return xato('Kabinetga qayta kiring.')
  if (rateLimited(c.chatId, 'azo-yetakchiga')) return xato('Xabarlar soni ko‘p. Birozdan keyin yozing.')
  try {
    return await f(c)
  } catch (e) {
    logError('kabinet-suhbat', e)
    return xato('Yuborib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.')
  }
}
async function mazmun(fd: FormData): Promise<{ xato: string } | { text: string; yangiFayl?: Fayl }> {
  const text = satr(fd.get('matn'))
  if (text.length > MATN_MAX) return { xato: `Xabar ${MATN_MAX} belgidan oshmasin.` }
  const f = await faylQabul(fd.get('fayl'))
  if (f && 'xato' in f) return f
  return text || f ? { text, yangiFayl: f ?? undefined } : { xato: 'Xabar matnini yozing.' }
}

/** Yetakchiga xabar yoki ochiq murojaatga qo‘shimcha (`suhbat`). Yetakchi uni kabinetida va Telegramida ko‘radi */
export async function yetakchigaYoz(fd: FormData): Promise<R> {
  return amal(async (c) => {
    const m = await mazmun(fd)
    if ('xato' in m) return xato(m.xato)
    const id = Number(fd.get('suhbat')) || 0
    if (id) {
      const t = await yetakchiSuhbati(c.id, id)
      const a = t && (t.kind === 'murojaat' ? await azoByChat(c.id) : await odamByChat(c.id, t.place, true))
      if (!t || !a?.place || a.place !== t.place || !(await oluvchi(t))) return xato('Bu suhbat yopilgan. Hozirgi yetakchingizga yangi xabar yozing.')
      if (t.status === 'kengashda') return xato('Murojaatingiz Kengashga uzatilgan. Qo‘shimchangizni Kengash bilan suhbatda yozing.')
      return (await azoYozdi(t, { ...a, place: a.place }, m, `sayt:${randomUUID()}`)) ? { ok: true, message: '', id } : xato('Yuborib bo‘lmadi.')
    }
    const j = await yetakchiJufti(c.id)
    if ('sabab' in j) return xato(j.sabab)
    const t = await yozishmaOch(j.y, j.a)
    return t && (await azoYozdi(t, j.a, m, `sayt:${randomUUID()}`)) ? { ok: true, message: '' } : xato('Yuborib bo‘lmadi.')
  })
}

/** Yetakchiga rasmiy murojaat: holati kuzatiladi, zarur bo‘lsa Kengashga uzatiladi */
export async function yetakchigaMurojaat(fd: FormData): Promise<R> {
  return amal(async (c) => {
    const tur = satr(fd.get('tur'))
    if (!APPEAL_TYPES.some((t) => t.value === tur)) return xato('Murojaat turini tanlang.')
    const m = await mazmun(fd)
    if ('xato' in m) return xato(m.xato)
    if (m.text.length < 15) return xato('Murojaat matnini to‘liqroq yozing: kamida bitta gap.')
    const j = await yetakchiJufti(c.id, true)
    if ('sabab' in j) return xato(j.sabab)
    const t = await murojaatOch(j.y, j.a, tur as Mavzu, m, `sayt:${randomUUID()}`)
    return t ? { ok: true, message: 'Murojaatingiz yuborildi.', id: t.id } : xato('Yuborib bo‘lmadi.')
  })
}

/** Kengashga xabar: botga yozilgandek xodimlar navbatiga tushadi, javobi botga ham, shu yerga ham keladi */
export async function kengashgaYoz(fd: FormData): Promise<R> {
  return amal(async (c) => {
    const m = await mazmun(fd)
    if ('xato' in m) return xato(m.xato)
    let fayl = {}
    if (m.yangiFayl) {
      // fayl Telegramda saqlanadi: nusxasi odamning o‘z suhbatida ham turadi
      try {
        const r = await botdan(c, 'Kabinetdan Kengashga yuborgan faylingiz', '', m, [])
        fayl = { fileId: r.fileId, fileName: m.yangiFayl.nom, fileKind: m.yangiFayl.rasm ? 'rasm' : 'fayl' }
      } catch (e) {
        if (e instanceof TgXato && e.kod === 403) return xato('Faylni yuborish uchun botni blokdan chiqaring.')
        throw e
      }
    }
    await yoz(c.id, { dir: 'in', text: m.text, key: `sayt:${randomUUID()}`, ...fayl })
    return { ok: true, message: '' }
  })
}

/** Yetakchining e’lonlarini olish yoki olmaslik (botdagi tugma bilan bir xil sozlama) */
export async function elonSozla(kelsin: boolean): Promise<R> {
  return amal(async (c) => {
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { ytElonYoq: kelsin !== true }, overrideAccess: true })
    return { ok: true, message: kelsin === true ? 'E’lonlar yoqildi.' : 'E’lonlar o‘chirildi.' }
  })
}
