'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { logError } from '@/lib/log-error'
import { band, bahola, elonHuquqi, elonQil, farqOl, holatOt, idOl, jurnal, type Kim, materialTop, mazmunOl, mazmunSaqla, ochiqRasmSupur, saytdanOl, tashkilotga } from '@/lib/material/oqim'
import { bahoTogri, CHEK, type Mazmun, tekshiriladi, tekshiruv, type Tur } from '@/lib/material/tur'
import { db } from '@/lib/tgchat/yozish'
import type { OrgMaterial, User } from '@/payload-types'

import { getUser, telegramSessiya } from './auth'
import { isId, str } from './guard'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const kim = (u: User): Kim => ({ tomon: 'matbuot', ism: u.name })
const ochiqXabar = (n: number) => (n ? ` Diqqat: ${n} ta rasm hali ochiq, chunki u saytning boshqa joyida ham ishlatilgan yoki o‘chirilmadi. Rasmlar kutubxonasini tekshiring.` : '')
const VAKOLAT = xato('E’lon qilish va rad etish matbuot xizmati rahbariga ruxsat etilgan.')

/** Har bir amal: rol tekshiruvi, materialni band qilish va xato bitta joyda */
async function amal(id: number, o: { vakolat?: boolean; band?: boolean }, f: (u: User, m: OrgMaterial) => Promise<R>): Promise<R> {
  try {
    const u = await getUser()
    if (!u || (u.role !== 'admin' && u.role !== 'muharrir')) return xato('Bu amal uchun ruxsat yo‘q.')
    if (o.vakolat && !elonHuquqi(u)) return VAKOLAT
    if (!isId(id)) return xato('Noto‘g‘ri so‘rov.')
    if (o.band) {
      const b = await band(id, u)
      if (!b.ok) return xato(b.kim ? `Bu materialni hozir ${b.kim} ko‘rib chiqmoqda.` : 'Material holati o‘zgargan. Sahifani yangilang.')
    }
    const m = await materialTop(id)
    if (!m || m.status === 'qoralama') return xato('Material topilmadi.')
    const r = await f(u, m)
    revalidatePath('/boshqaruv/materiallar', 'layout')
    return r
  } catch (e) {
    logError('material-panel', e)
    return xato('Bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

/** Bo‘limni hamma yetakchilar uchun ochish yoki yopish: faqat brauzerda parol bilan kirgan administrator */
export async function materialBolimi(ha: boolean): Promise<R> {
  const u = await getUser()
  if (u?.role !== 'admin' || (await telegramSessiya())) return xato('Bu amal faqat brauzerda parol bilan kirgan administratorga ruxsat etilgan.')
  if (typeof ha !== 'boolean') return xato('Noto‘g‘ri so‘rov.')
  await (await db()).updateGlobal({ slug: 'yetakchi-sozlama', data: { materiallar: ha }, overrideAccess: true })
  revalidatePath('/boshqaruv/materiallar', 'layout')
  revalidatePath('/[locale]/yetakchi', 'layout')
  return { ok: true, message: ha ? 'Materiallar va reyting bo‘limi yetakchilarga ochildi.' : 'Bo‘lim yopildi. Yuborilgan va e’lon qilingan materiallar saqlanadi.' }
}

export async function materialOl(id: number): Promise<R> {
  return amal(id, { band: true }, async (u, m) => {
    if (idOl(m.reviewer) === u.id && m.status === 'korilmoqda') await jurnal(id, kim(u), 'Ko‘rib chiqishni boshladi')
    return { ok: true, message: 'Material Sizga biriktirildi.' }
  })
}

/** Tahrir: rasm qo‘shilmaydi, faqat tartibi, izohi o‘zgaradi yoki olib tashlanadi */
export async function materialTahrir(id: number, x: Mazmun): Promise<R> {
  const u0 = await getUser()
  const m0 = isId(id) ? await materialTop(id) : null
  const elonda = m0?.status === 'elon' || m0?.status === 'rejada'
  return amal(id, elonda ? { vakolat: true } : { band: true }, async (u, m) => {
    if (!x || typeof x !== 'object' || !u0) return xato('Noto‘g‘ri so‘rov.')
    const eski = mazmunOl(m)
    const t = (k: keyof typeof CHEK) => toJoriyAlifbo(str((x as unknown as Record<string, unknown>)[k], CHEK[k]))
    const bor = new Map(eski.photos.map((p) => [p.id, p]))
    const photos = (Array.isArray(x.photos) ? x.photos : []).filter((p) => bor.has(Number(p?.id))).map((p) => ({ id: Number(p.id), alt: toJoriyAlifbo(str(p.alt, CHEK.alt)) }))
    const sana = typeof x.eventDate === 'string' && !Number.isNaN(Date.parse(x.eventDate)) ? new Date(x.eventDate).toISOString() : ''
    const yangi: Mazmun = { ...eski, title: t('title').trim(), excerpt: t('excerpt'), body: t('body'), eventDate: sana, eventPlace: t('eventPlace'), albumType: str(x.albumType, 20), video: str(x.video, 200).trim(), authorName: t('authorName').trim(), photos: [...new Map(photos.map((p) => [p.id, p])).values()] }
    const f = farqOl(eski, yangi)
    if (!f.length) return xato('Hech narsa o‘zgarmadi.')
    if (elonda) {
      const yoq = tekshiruv(m.kind as Tur, yangi, 0).find((q) => q.shart && !q.ok)
      if (yoq) return xato(`Saqlab bo‘lmaydi: ${yoq.t.toLocaleLowerCase('uz')}.`)
    }
    if (!(await mazmunSaqla(id, yangi, ['navbatda', 'korilmoqda', 'rejada', 'elon']))) return xato('Material holati o‘zgargan. Sahifani yangilang.')
    await jurnal(id, kim(u), m.status === 'elon' ? 'E’lon qilinganini tuzatdi' : 'Tahrirladi', undefined, f)
    if (m.status !== 'elon') return { ok: true, message: 'Saqlandi. O‘zgarishlar tashkilotga ko‘rinadi.' }
    const r = await elonQil(id, kim(u), ['elon'])
    // olib tashlangan rasm havolasi orqali ham ochilmasin
    if (!r.ok) return r
    const qolgan = await ochiqRasmSupur(eski.photos.filter((p) => !yangi.photos.some((q) => q.id === p.id)).map((p) => p.id))
    return { ok: true, message: `Tuzatildi, saytda ham yangilandi.${ochiqXabar(qolgan)}` }
  })
}

export async function materialQaytar(id: number, izohIn: string): Promise<R> {
  const izoh = str(izohIn, 1500).trim()
  if (izoh.length < 10) return xato('Nimani tuzatish kerakligini yozing.')
  return amal(id, { band: true }, async (u, m) => {
    if (!(await holatOt(id, ['korilmoqda'], 'qaytarildi'))) return xato('Material holati o‘zgargan.')
    await jurnal(id, kim(u), 'Qayta ishlashga yubordi', izoh)
    after(() => tashkilotga(m, `Material qayta ishlashga yuborildi: “${m.title}”.\n\nIzoh: ${izoh}`))
    return { ok: true, message: 'Izoh bilan qaytarildi, tashkilotga xabar boradi.' }
  })
}

export async function materialRad(id: number, sababIn: string): Promise<R> {
  const sabab = str(sababIn, 1000).trim()
  if (sabab.length < 10) return xato('Rad etish sababini yozing.')
  return amal(id, { vakolat: true, band: true }, async (u, m) => {
    if (!(await holatOt(id, ['korilmoqda'], 'rad'))) return xato('Material holati o‘zgargan.')
    await (await db()).update({ collection: 'org-materials', id, data: { decidedBy: u.name }, overrideAccess: true })
    await jurnal(id, kim(u), 'Rad etdi', sabab)
    after(() => tashkilotga(m, `Material rad etildi: “${m.title}”.\n\nSababi: ${sabab}`))
    return { ok: true, message: 'Rad etildi, sababi tashkilotga yuboriladi.' }
  })
}

type Elon = { baho: unknown; bosh: boolean; kanal: boolean; vaqt: string }
/** E’lon qilish yoki vaqtini belgilash. Sifat bahosi majburiy: reyting shunga tayanadi */
export async function materialElon(id: number, o: Elon): Promise<R> {
  if (!o || !bahoTogri(o.baho)) return xato('Sifat bahosining hamma mezonini belgilang.')
  const { baho } = o
  const vaqt = typeof o.vaqt === 'string' && o.vaqt ? Date.parse(o.vaqt) : null
  if (vaqt !== null && (Number.isNaN(vaqt) || vaqt < Date.now() + 60_000 || vaqt > Date.now() + 90 * 86_400_000)) return xato('E’lon vaqti kelajakda va 90 kundan oshmasin.')
  return amal(id, { vakolat: true, band: true }, async (u, m) => {
    const yoq = tekshiruv(m.kind as Tur, mazmunOl(m)).find((q) => q.shart && !q.ok)
    if (yoq) return xato(`E’lon qilib bo‘lmaydi: ${yoq.t.toLocaleLowerCase('uz')}.`)
    await bahola(id, baho, u.id)
    await (await db()).update({ collection: 'org-materials', id, data: { onHome: o.bosh === true, toChannel: o.kanal === true, decidedBy: u.name, scheduledAt: vaqt ? new Date(vaqt).toISOString() : null }, overrideAccess: true })
    if (!vaqt) return elonQil(id, kim(u), ['korilmoqda'])
    if (!(await holatOt(id, ['korilmoqda'], 'rejada'))) return xato('Material holati o‘zgargan.')
    const t = new Date(vaqt).toLocaleString('ru-RU', { timeZone: 'Asia/Tashkent', dateStyle: 'short', timeStyle: 'short' })
    await jurnal(id, kim(u), 'E’lon vaqtini belgiladi', t)
    after(() => tashkilotga(m, `Materialingiz tasdiqlandi: “${m.title}”.\nE’lon vaqti: ${t}.`))
    return { ok: true, message: `Vaqti belgilandi: ${t}` }
  })
}

export async function rejaniBekor(id: number): Promise<R> {
  return amal(id, { vakolat: true }, async (u) => {
    if (!(await holatOt(id, ['rejada'], 'korilmoqda'))) return xato('Material allaqachon e’lon qilingan.')
    await (await db()).update({ collection: 'org-materials', id, data: { scheduledAt: null, reviewer: u.id, reviewAt: new Date().toISOString() }, overrideAccess: true })
    await jurnal(id, kim(u), 'Belgilangan vaqtni bekor qildi')
    return { ok: true, message: 'Material ko‘rib chiqishga qaytdi.' }
  })
}

export async function materialSaytdanOl(id: number, sababIn: string): Promise<R> {
  const sabab = str(sababIn, 500).trim()
  if (sabab.length < 5) return xato('Sababini yozing.')
  return amal(id, { vakolat: true }, async (u, m) => {
    const r = await saytdanOl(m, kim(u), sabab)
    return r.ok ? { ok: true, message: `Material saytdan olindi.${ochiqXabar(r.ochiq)}` } : xato('Material saytda emas.')
  })
}

export async function qaytaElon(id: number): Promise<R> {
  return amal(id, { vakolat: true }, async (u, m) => (tekshiriladi(m.status) ? xato('Material hali tekshiruvda.') : elonQil(id, kim(u), ['olindi'])))
}

/** Xodimga e’lon qilish vakolati: faqat administrator beradi. Muddat berilsa, o‘tgach o‘zi tugaydi */
export async function vakolatBer(userId: number, ha: boolean, muddat: string): Promise<R> {
  const u = await getUser()
  if (u?.role !== 'admin') return xato('Vakolatni faqat administrator beradi.')
  // xodimlar huquqi bot ichida, parolsiz ochilgan panelda o‘zgarmaydi (users-actions.ts bilan bir qoida)
  if (await telegramSessiya()) return xato('Vakolat berish uchun panelga brauzerda parol bilan kiring.')
  if (!isId(userId) || typeof ha !== 'boolean') return xato('Noto‘g‘ri so‘rov.')
  const t = typeof muddat === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(muddat) ? new Date(`${muddat}T23:59:59+05:00`) : null
  if (ha && t && t.getTime() < Date.now()) return xato('Muddat bugundan keyin bo‘lsin.')
  const payload = await db()
  const x = await payload.findByID({ collection: 'users', id: userId, depth: 0, overrideAccess: true, disableErrors: true })
  if (x?.role !== 'muharrir') return xato('Vakolat muharrir roli bor xodimga beriladi.')
  await payload.update({ collection: 'users', id: userId, data: { elonVakolat: ha, elonMuddat: ha && t ? t.toISOString() : null }, user: u, overrideAccess: false })
  payload.logger.info(`[material] vakolat ${ha ? 'berildi' : 'olindi'}: xodim #${userId}, bergan #${u.id}`)
  revalidatePath('/boshqaruv/materiallar')
  return { ok: true, message: ha ? 'Vakolat berildi.' : 'Vakolat olindi.' }
}
