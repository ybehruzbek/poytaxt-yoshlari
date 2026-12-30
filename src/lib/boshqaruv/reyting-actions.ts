'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { blok, etirozYop, ikkinchiBaho, tanlovda, tashkilotlar, yakunla } from '@/lib/material/holat'
import { bahola, elonHuquqi, idOl, jurnal, materialTop } from '@/lib/material/oqim'
import { bahoJami, bahoTogri } from '@/lib/material/tur'
import { davrKaliti } from '@/lib/material/reyting'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db } from '@/lib/tgchat/yozish'
import { yetakchiChati } from '@/lib/yetakchi/azolar'
import type { User } from '@/payload-types'

import { getUser } from './auth'
import { isId, str } from './guard'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })

/** `rahbar` — administrator yoki e’lon qilish vakolati bor xodim */
async function amal(rahbar: boolean, f: (u: User) => Promise<R>): Promise<R> {
  try {
    const u = await getUser()
    if (!u || (u.role !== 'admin' && u.role !== 'muharrir')) return xato(await ruxsatYoq())
    if (rahbar && !elonHuquqi(u)) return xato('Bu amal matbuot xizmati rahbariga ruxsat etilgan.')
    const r = await f(u)
    if (r.ok) {
      revalidatePath('/boshqaruv/reyting')
      revalidatePath('/boshqaruv/materiallar', 'layout')
    }
    return r
  } catch (e) {
    logError('reyting-panel', e)
    return xato('Bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}
const yetakchiga = async (place: string, text: string) => {
  const y = await amaldagiYetakchi(place)
  const c = y && yetakchiChati(y)
  if (c) await xabarBer(c, text)
}

export async function davrniYakunla(kalit: string): Promise<R> {
  return amal(true, async (u) => {
    const d = davrKaliti(str(kalit, 20))
    if (!d) return xato('Davr noto‘g‘ri.')
    const e = await yakunla(d, u.name)
    return e ? xato(e) : { ok: true, message: `${d.nom} yakunlandi. Natija muhrlandi, tashkilotlar 5 ish kuni ichida e’tiroz bildirishi mumkin.` }
  })
}

export async function etirozJavob(id: number, ha: boolean, javobIn: string): Promise<R> {
  const javob = str(javobIn, 1000).trim()
  if (!isId(id) || typeof ha !== 'boolean') return xato('Noto‘g‘ri so‘rov.')
  if (javob.length < 10) return xato('Javobni asoslab yozing.')
  return amal(true, async (u) => {
    const payload = await db()
    const e = await payload.findByID({ collection: 'org-appeals', id, depth: 0, overrideAccess: true, disableErrors: true })
    const d = e && davrKaliti(e.period)
    if (!e || !d || e.status !== 'yangi') return xato('E’tiroz allaqachon ko‘rib chiqilgan.')
    const b = await etirozYop(id, d, e.place, ha, javob, u.name)
    if (!b) return xato('E’tiroz allaqachon ko‘rib chiqilgan.')
    const ball = ha && b.yangi !== null ? (b.yangi === b.eski ? `Ball o‘zgarmadi: ${b.yangi}.` : `Yangi ball: ${b.yangi} (avval ${b.eski ?? 'berilmagan'}).`) : ''
    after(() => yetakchiga(e.place, `Reyting bo‘yicha e’tirozingiz ${ha ? 'qabul qilindi' : 'rad etildi'}. Davr: ${d.nom}.\n${ball ? `${ball}\n` : ''}\nJavob: ${javob}`))
    return { ok: true, message: ha ? `E’tiroz qabul qilindi. ${ball}` : 'E’tiroz rad etildi.' }
  })
}

/** E’tirozdan keyin yoki xato topilganda: e’lon qilingan material bahosini o‘zgartirish. Sababi tarixda qoladi */
export async function bahoOzgartir(id: number, baho: unknown, izohIn: string): Promise<R> {
  const izoh = str(izohIn, 500).trim()
  if (!isId(id) || !bahoTogri(baho)) return xato('Hamma mezonni belgilang.')
  if (izoh.length < 5) return xato('Baho nima uchun o‘zgarganini yozing.')
  return amal(true, async (u) => {
    const m = await materialTop(id)
    if (!m || m.quality == null || !['elon', 'olindi', 'rejada'].includes(m.status)) return xato('Material hali baholanmagan.')
    await bahola(id, baho, u.id)
    await jurnal(id, { tomon: 'matbuot', ism: u.name }, 'Sifat bahosini o‘zgartirdi', izoh, [{ k: 'baho', t: 'Sifat bahosi', eski: String(m.quality), yangi: String(bahoJami(baho)) }])
    return { ok: true, message: `Baho yangilandi: ${bahoJami(baho)}. Yakunlangan davr natijasi faqat e’tiroz orqali o‘zgaradi.` }
  })
}

/** Tanlab qayta baholash: birinchi bahoni qo‘ygan xodim o‘zini o‘zi tekshirmaydi */
export async function qaytaBahola(id: number, baho: unknown): Promise<R> {
  if (!isId(id) || !bahoTogri(baho)) return xato('Hamma mezonni belgilang.')
  return amal(false, async (u) => {
    const m = await materialTop(id)
    if (!m || m.quality == null || m.quality2 != null || !['elon', 'olindi', 'rejada'].includes(m.status)) return xato('Material allaqachon qayta baholangan yoki hali baholanmagan.')
    const birinchi = idOl(m.scoredBy)
    if (!birinchi) return xato('Birinchi bahoni kim qo‘ygani noma’lum, shuning uchun qayta baholab bo‘lmaydi.')
    if (birinchi === u.id) return xato('Birinchi bahoni o‘zingiz qo‘ygansiz. Qayta baholashni boshqa xodim bajaradi.')
    const n = bahoJami(baho)
    if (!(await tanlovda(m))) return xato('Bu material qayta baholash uchun tanlanmagan.')
    if (!(await ikkinchiBaho(id, m.quality, n, u))) return xato('Baho shu orada o‘zgargan. Sahifani yangilang.')
    const farq = Math.abs(n - m.quality)
    await jurnal(id, { tomon: 'matbuot', ism: u.name }, 'Qayta baholadi', farq > 20 ? `Farq ${farq} ball: birgalikda ko‘rib chiqish kerak.` : undefined, [{ k: 'baho2', t: 'Ikkinchi baho', eski: String(m.quality), yangi: String(n) }])
    return { ok: true, message: farq > 20 ? `Ikkinchi baho: ${n}. Farq ${farq} ball, birinchi baholovchi bilan birga ko‘rib chiqing.` : `Ikkinchi baho: ${n}. Farq me’yorda.` }
  })
}

export async function tashkilotBlok(place: string, kun: number, sababIn: string): Promise<R> {
  const sabab = str(sababIn, 500).trim()
  if (![3, 7, 14, 30].includes(kun)) return xato('Muddatni tanlang.')
  if (sabab.length < 10) return xato('Sababini yozing: u tashkilotga yuboriladi.')
  return amal(true, async (u) => {
    if (typeof place !== 'string' || !(await tashkilotlar()).some((t) => t.place === place)) return xato('Tashkilot topilmadi.')
    if (await blok(place)) return xato('Tashkilot allaqachon bloklangan.')
    const until = new Date(Date.now() + kun * 86_400_000)
    await (await db()).create({ collection: 'org-blocks', data: { place, reason: sabab, until: until.toISOString(), by: u.name }, overrideAccess: true })
    const sana = until.toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })
    after(() => yetakchiga(place, `Tashkilotingizning material yuborishi ${sana} gacha to‘xtatildi.\nSababi: ${sabab}\n\nE’lon qilingan materiallaringiz saytda qoladi, kabinetning boshqa bo‘limlari ishlaydi. Savolingiz bo‘lsa, shu yerga yozing.`))
    return { ok: true, message: `Material yuborish ${sana} gacha to‘xtatildi.` }
  })
}

export async function blokOl(place: string): Promise<R> {
  return amal(true, async (u) => {
    const b = typeof place === 'string' ? await blok(place) : null
    if (!b) return xato('Tashkilot bloklanmagan.')
    await (await db()).update({ collection: 'org-blocks', id: b.id, data: { liftedAt: new Date().toISOString(), liftedBy: u.name }, overrideAccess: true })
    after(() => yetakchiga(place, 'Tashkilotingizga material yuborish qayta ochildi.'))
    return { ok: true, message: 'Blok olindi.' }
  })
}
