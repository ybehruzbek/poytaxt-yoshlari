'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { type Bayram, GURUHLAR, isGuruh, ochiqmi, tayyormi } from '@/lib/tabrik/bayramlar'
import { bayramOl } from '@/lib/tabrik/baza'
import { tabrikBoshla, sinovBelgisi, tabrikHolati, tabrikQayta, tabrikSinovi, tabrikTarqat, tabrikToxtat } from '@/lib/tabrik/yubor'
import { botYoqilgan } from '@/lib/tgchat/api'

import { getUser, telegramSessiya } from './auth'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const YOL = '/boshqaruv/tabriknoma'
const sana = (s: string) => s.split('-').reverse().join('.')
const yopiq = (b: Bayram) => (ochiqmi(b, bugunSana()) ? null : `Bu tabriknoma ${sana(b.dan)} dan ${sana(b.gacha)} gacha yuboriladi.`)

/** Uchala tabriknoma namunasi administratorning o‘z Telegramiga boradi */
export async function tabrikSina(bayram: unknown): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (!botYoqilgan()) return xato('Telegram bot ulanmagan.')
  const b = await bayramOl(bayram)
  if (!b) return xato('Noto‘g‘ri so‘rov.')
  if (!GURUHLAR.some((g) => tayyormi(b, g.v))) return xato('Avval kamida bitta rasm yuklang.')
  if (!user.tgId) return xato('Avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.')
  try {
    const o = await tabrikSinovi(b, user.tgId)
    await sinovBelgisi(b)
    revalidatePath(YOL)
    return { ok: true, message: `Namunalar Telegramingizga yuborildi. Telegramdagi o‘lchami: ${o.eni} × ${o.boyi}.` }
  } catch (e) {
    logError('tabrik-sinov', e)
    return xato('Yuborib bo‘lmadi. Botda /start bosganingizni tekshirib, qayta urinib ko‘ring.')
  }
}

/** Kelajakdagi “2027-03-21T09:00” (Toshkent vaqti); noto‘g‘ri bo‘lsa — null */
const vaqtOl = (x: string) => {
  const d = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(x) ? new Date(`${x}:00+05:00`) : null
  return d && !Number.isNaN(d.getTime()) ? d : null
}

/** Ommaviy yuborishga ruxsat: parol bilan kirgan administrator, tayyor guruh */
async function ruxsat(bayram: unknown, guruh: unknown) {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (await telegramSessiya()) return xato('Ommaviy yuborish uchun panelga brauzerda parol bilan kiring.')
  const b = await bayramOl(bayram)
  if (!b || !isGuruh(guruh)) return xato('Noto‘g‘ri so‘rov.')
  if (!tayyormi(b, guruh)) return xato('Avval shu guruh rasmini yuklang.')
  if (!botYoqilgan()) return xato('Telegram bot ulanmagan.')
  return { user, b, guruh, nomi: GURUHLAR.find((g) => g.v === guruh)!.t }
}

/**
 * Guruhga yuborishni boshlash. `soni` — administrator ekranda ko‘rib tasdiqlagan son; `vaqt` berilsa, yuborish o‘sha paytda boshlanadi.
 * Keyin qo‘shilganlarga ham tabrik bayram tugaguncha o‘zi boradi.
 */
export async function tabrikYubor(bayram: unknown, guruh: unknown, soni: unknown, vaqt: unknown = ''): Promise<R> {
  const x = await ruxsat(bayram, guruh)
  if ('ok' in x) return x
  const { b, user, nomi } = x
  if (typeof soni !== 'number' || typeof vaqt !== 'string') return xato('Noto‘g‘ri so‘rov.')
  const h = (await tabrikHolati(b)).find((y) => y.v === x.guruh)!
  if (h.qoldi !== soni) {
    revalidatePath(YOL)
    return xato(`Oluvchilar soni o‘zgardi: ${h.qoldi}. Qaytadan tasdiqlang.`)
  }
  if (vaqt) {
    const v = vaqtOl(vaqt)
    if (!v || v.getTime() < Date.now() + 60_000) return xato('Kelajakdagi kun va vaqtni tanlang.')
    if (!ochiqmi(b, bugunSana(v))) return xato(`Vaqt bayram kunlari ichida bo‘lsin: ${sana(b.dan)} dan ${sana(b.gacha)} gacha.`)
    await tabrikBoshla(b, x.guruh, { kim: user.name, vaqt: v })
    revalidatePath(YOL)
    return { ok: true, message: `${nomi}: yuborish ${sana(vaqt.slice(0, 10))}, soat ${vaqt.slice(11)} da o‘zi boshlanadi.` }
  }
  const y = yopiq(b)
  if (y) return xato(y)
  await tabrikBoshla(b, x.guruh, { kim: user.name })
  after(() => tabrikTarqat(b, x.guruh))
  revalidatePath(YOL)
  return { ok: true, message: h.qoldi ? `${nomi}: ${h.qoldi} kishiga yuborish boshlandi.` : `${nomi}: yangi qo‘shilganlarga ${sana(b.gacha)} gacha o‘zi boradi.` }
}

/** Uzilish sababli yetmaganlarga yana bir marta */
export async function tabrikQaytaYubor(bayram: unknown, guruh: unknown): Promise<R> {
  const x = await ruxsat(bayram, guruh)
  if ('ok' in x) return x
  const y = yopiq(x.b)
  if (y) return xato(y)
  const n = await tabrikQayta(x.b, x.guruh)
  if (!n) return xato('Qayta yuboriladigan odam yo‘q.')
  await tabrikBoshla(x.b, x.guruh, { kim: x.user.name })
  after(() => tabrikTarqat(x.b, x.guruh))
  revalidatePath(YOL)
  return { ok: true, message: `${x.nomi}: ${n} kishiga qayta yuborilmoqda.` }
}

export async function tabrikToxta(bayram: unknown, guruh: unknown): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  const b = await bayramOl(bayram)
  if (!b || !isGuruh(guruh)) return xato('Noto‘g‘ri so‘rov.')
  await tabrikToxtat(b, guruh)
  revalidatePath(YOL)
  return { ok: true, message: 'To‘xtatildi: tabrik endi hech kimga bormaydi. Keyin yana davom ettirish mumkin.' }
}
