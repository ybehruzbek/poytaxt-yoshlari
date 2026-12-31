'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { type Bayram, bayramTop, GURUHLAR, isGuruh, ochiqmi } from '@/lib/tabrik/bayramlar'
import { tabrikBoshla, tabrikHolati, tabrikSinovi, tabrikTarqat, tabrikToxtat } from '@/lib/tabrik/yubor'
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
  const b = bayramTop(bayram)
  if (!b) return xato('Noto‘g‘ri so‘rov.')
  if (!user.tgId) return xato('Avval “Hisobim” bo‘limida Telegram hisobingizni bog‘lang.')
  try {
    const o = await tabrikSinovi(b, user.tgId)
    return { ok: true, message: `Uchta namuna Telegramingizga yuborildi. Telegramdagi o‘lchami: ${o.eni} × ${o.boyi}.` }
  } catch (e) {
    logError('tabrik-sinov', e)
    return xato('Yuborib bo‘lmadi. Botda /start bosganingizni tekshirib, qayta urinib ko‘ring.')
  }
}

/** Guruhga yuborishni boshlash. `soni` — administrator ekranda ko‘rib tasdiqlagan son */
export async function tabrikYubor(bayram: unknown, guruh: unknown, soni: unknown): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  if (await telegramSessiya()) return xato('Ommaviy yuborish uchun panelga brauzerda parol bilan kiring.')
  const b = bayramTop(bayram)
  if (!b || !isGuruh(guruh) || typeof soni !== 'number') return xato('Noto‘g‘ri so‘rov.')
  const y = yopiq(b)
  if (y) return xato(y)
  if (!botYoqilgan()) return xato('Telegram bot ulanmagan.')
  const h = (await tabrikHolati(b)).find((x) => x.v === guruh)
  if (!h?.qoldi) return xato('Bu guruhda tabriknoma olmagan odam qolmagan.')
  if (h.qoldi !== soni) {
    revalidatePath(YOL)
    return xato(`Oluvchilar soni o‘zgardi: ${h.qoldi}. Qaytadan tasdiqlang.`)
  }
  await tabrikBoshla(b, guruh)
  after(() => tabrikTarqat(b, guruh))
  revalidatePath(YOL)
  return { ok: true, message: `${GURUHLAR.find((g) => g.v === guruh)!.t}: ${h.qoldi} kishiga yuborish boshlandi.` }
}

export async function tabrikToxta(bayram: unknown, guruh: unknown): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return xato(await ruxsatYoq())
  const b = bayramTop(bayram)
  if (!b || !isGuruh(guruh)) return xato('Noto‘g‘ri so‘rov.')
  await tabrikToxtat(b, guruh)
  revalidatePath(YOL)
  return { ok: true, message: 'Yuborish to‘xtatildi. Qolganlarga keyin davom ettirish mumkin.' }
}
