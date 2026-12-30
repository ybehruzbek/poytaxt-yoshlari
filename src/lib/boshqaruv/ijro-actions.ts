'use server'


import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { ijroIzoh, ijroOl, ijroQabul, ijroQayta, ijroUzat, javobsizYop, kengashJavobi } from '@/lib/yetakchi/ijro'

import { after, revalidatePath } from './keyin'
import { getUser } from './auth'
import { isId, str } from './guard'
import { qayd } from './jurnal'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })

/** Murojaat bilan administrator va operator ishlaydi */
async function amal(id: number, f: (kim: string) => Promise<R>, natija = ''): Promise<R> {
  const user = await getUser()
  if (!user || (user.role !== 'admin' && user.role !== 'operator')) return xato(await ruxsatYoq())
  if (!isId(id)) return xato('Noto‘g‘ri so‘rov.')
  try {
    const r = await f(user.name || 'Kengash xodimi')
    if (r.ok && natija) after(() => guruhdaBelgila([`murojaat:${id}`], natija, `ijro:${id}`))
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    revalidatePath('/boshqaruv/ijro')
    revalidatePath('/boshqaruv')
    return r
  } catch (e) {
    logError('murojaat-ijro', e)
    return xato('Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}
const muddatXatosi = (m: string) => (!sanaTogri(m) || m <= bugunSana() ? 'Muddat bugungi kundan keyin bo‘lsin.' : m > new Date(Date.now() + 60 * 86400_000).toISOString().slice(0, 10) ? 'Muddat 60 kundan oshmasin.' : null)
const matn = (x: unknown, max: number) => str(x, max).trim()

export async function murojaatniYonaltir(id: number, place: string, muddat: string, izoh: string, fayl: boolean): Promise<R> {
  const e = muddatXatosi(str(muddat, 10))
  if (e) return xato(e)
  return amal(id, (kim) => ijroUzat(id, { place: str(place, 200), muddat: str(muddat, 10), izoh: matn(izoh, 1000), fayl: fayl === true, kim }), 'Yetakchiga yuborildi')
}
export async function murojaatniOl(id: number, sabab: string): Promise<R> {
  return amal(id, (kim) => ijroOl(id, matn(sabab, 1000), kim))
}
export async function yetakchigaIzoh(id: number, text: string): Promise<R> {
  const t = matn(text, 2000)
  return t.length < 3 ? xato('Izohni yozing.') : amal(id, (kim) => ijroIzoh(id, t, kim))
}
export async function natijaniQaytar(id: number, text: string, muddat: string): Promise<R> {
  const t = matn(text, 2000)
  if (t.length < 5) return xato('Nimani to‘ldirish kerakligini yozing.')
  const e = muddatXatosi(str(muddat, 10))
  return e ? xato(e) : amal(id, (kim) => ijroQayta(id, t, str(muddat, 10), kim))
}
export async function natijaniQabulQil(id: number, javob: string): Promise<R> {
  const t = matn(javob, 3000)
  return t.length < 10 ? xato('Murojaatchiga boradigan javobni yozing.') : amal(id, (kim) => ijroQabul(id, t, kim), 'Natija qabul qilindi, murojaat yopildi')
}
export async function murojaatgaJavob(id: number, javob: string, yop: boolean): Promise<R> {
  const t = matn(javob, 3000)
  if (t.length < 10) return xato('Murojaatchiga boradigan javobni yozing.')
  return amal(id, async (kim) => {
    const r = await kengashJavobi(id, t, yop === true, kim)
    if (r.ok) await qayd('appeals', id, yop ? 'Javob berildi va yopildi' : 'Javob berildi')
    return r
  }, yop ? 'Javob berildi, murojaat yopildi' : 'Javob berildi')
}
export async function murojaatniJavobsizYop(id: number, sabab: string): Promise<R> {
  const t = matn(sabab, 500)
  if (t.length < 5) return xato('Javobsiz yopish sababini yozing.')
  return amal(id, async () => {
    const r = await javobsizYop(id)
    if (r.ok) await qayd('appeals', id, 'Javobsiz yopildi', t)
    return r
  }, 'Javobsiz yopildi')
}
