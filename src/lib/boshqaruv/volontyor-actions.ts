'use server'


import { toJoriyAlifbo } from '@/lib/alifbo'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana, nuqtali, sanaTogri } from '@/lib/guvohnoma/muddat'
import { birOdam } from '@/lib/guvohnoma/shaxs-kaliti'
import { tahrirTekshir } from '@/lib/guvohnoma/tahrir'
import { ozgarishlar, type TahrirMalumot, tahrirMatni, volMalumoti } from '@/lib/guvohnoma/tahrir-matn'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { darajaXabari, volBekorXabari, volBer, volBorMatni, volBoshqasi, VOL_TABRIK, volSora, volYubor, YOSH_XATOSI, yoshCheklovi } from '@/lib/guvohnoma/volontyor'
import { isVolDaraja, jamiSoat, SOAT_MAX, volMuddat, yetishmaydi } from '@/lib/guvohnoma/volontyor-daraja'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { logError } from '@/lib/log-error'
import { guruhKodi } from '@/lib/tgchat/guruh'
import { volontyorgaXabar } from '@/lib/tgchat/volontyor'

import type { Volunteer } from '@/payload-types'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser } from './auth'
import { isId } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

/** Volontyorlar guruhini ulash uchun bir martalik havola: faqat administrator */
export async function guruhUlash(): Promise<{ ok: true; url: string; kod: string } | { ok: false; message: string }> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Guruhni faqat administrator ulaydi.') }
  try {
    return { ok: true, ...(await guruhKodi()) }
  } catch (e) {
    logError('telegram-guruh', e)
    return { ok: false, message: 'Telegram bot bilan bog‘lanib bo‘lmadi.' }
  }
}

/** Qabul xabarini (guruh havolasi bilan) yuborish yoki qayta yuborish */
export async function volontyorXabari(id: number): Promise<{ ok: boolean; message: string }> {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return { ok: false, message: await ruxsatYoq() }
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const r = await volontyorgaXabar(id, true)
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  return r
}

type R = { ok: boolean; message: string }
const xodim = async () => {
  const u = await getUser()
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}
const yangilash = () => revalidatePath('/boshqaruv/kiruvchi', 'layout')
const matn = (x: unknown, n: number) => (typeof x === 'string' ? toJoriyAlifbo(x.trim().replace(/\s+/g, ' ').slice(0, n)) : '')
const ruxsat = async (): Promise<R> => ({ ok: false, message: await ruxsatYoq() })
const XATO: R = { ok: false, message: 'Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.' }

/** Guvohnoma berish yoki uning darajasi, yo‘nalishi va jamoasini o‘zgartirish. Darajani faqat administrator almashtiradi */
export async function volGuvohnoma(id: number, x: { level: string; direction: string; team: string }): Promise<R> {
  const user = await xodim()
  if (!user) return ruxsat()
  if (!isId(id) || !isVolDaraja(x?.level)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const { level } = x
  const direction = matn(x.direction, 80)
  const team = matn(x.team, 60)
  if (!direction) return { ok: false, message: 'Yo‘nalishini tanlang.' }
  if (level === 'lider' && team.length < 3) return { ok: false, message: 'Lider volontyorning jamoasini yozing, masalan: Ekologiya, 1-jamoa.' }
  try {
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (v?.status !== 'qabul') return { ok: false, message: 'Guvohnoma faqat qabul qilingan volontyorga beriladi.' }
      if (level !== (v.level ?? 'volontyor') && user.role !== 'admin') return { ok: false, message: 'Darajani faqat administrator o‘zgartiradi.' }
      const kam = yetishmaydi(v)
      if (kam.length) return { ok: false, message: `Ma’lumot yetishmaydi: ${kam.join(', ')}.` }
      if (v.certNo && guvohnomaHolati(v, bugunSana()) === 'bekor') return { ok: false, message: 'Guvohnoma bekor qilingan, avval uni tiklang.' }
      if ((await yoshCheklovi(v.birthDate)).has(direction)) return { ok: false, message: YOSH_XATOSI }
      const bor = !!v.certNo
      const boshqa = bor ? null : await volBoshqasi(payload, v)
      if (boshqa) return { ok: false, message: volBorMatni(boshqa) }
      if (bor && v.level === level && v.direction === direction && (v.team ?? '') === team) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
      await payload.update({ collection: 'volunteers', id, data: { level, direction, team: team || null }, overrideAccess: true })
      const z = await volBer(payload, id)
      if (!z) return XATO
      after(() => volYubor(z, bor ? darajaXabari(z) : VOL_TABRIK, bor))
      await qayd('volunteers', id, bor ? 'Guvohnoma yangilandi' : 'Guvohnoma berildi', z.certNo ?? undefined)
      return { ok: true, message: `${bor ? 'Guvohnoma yangilandi' : `Guvohnoma berildi: ${z.certNo}`}${z.tgChat ? ', volontyorga yuborilmoqda' : '. Volontyorda Telegram yo‘q'}` }
    })
    yangilash()
    return r
  } catch (e) {
    logError('volontyor-guvohnoma', e)
    return XATO
  }
}

/** Volontyorning shaxsiy ma’lumotidagi xatoni tuzatish: raqami, darajasi va soatlari o‘zgarmaydi. `asl` — xodim ko‘rib turgan ma’lumot */
export async function volTahrir(id: number, asl: TahrirMalumot, yangi: TahrirMalumot, izoh: string): Promise<R> {
  if (!(await xodim())) return ruxsat()
  if (!isId(id) || !asl || !yangi || typeof izoh !== 'string' || izoh.length > 500) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const t = await tahrirTekshir({ ...yangi, email: '', citizenship: 'uz' }, true)
    if ('xato' in t) return { ok: false, message: t.xato }
    const d = volMalumoti(t.data)
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (!v?.certNo || v.status !== 'qabul' || guvohnomaHolati(v, bugunSana()) === 'bekor') return { ok: false, message: 'Guvohnoma topilmadi yoki bekor qilingan.' }
      if (ozgarishlar(volMalumoti(asl), volMalumoti(v)).length) return { ok: false, message: 'Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qaytadan tuzating.' }
      const l = ozgarishlar(volMalumoti(v), d)
      if (!l.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
      if (d.birthDate > bugunSana()) return { ok: false, message: 'Tug‘ilgan sanani to‘g‘ri kiriting.' }
      if (v.direction && (await yoshCheklovi(d.birthDate)).has(v.direction)) return { ok: false, message: YOSH_XATOSI }
      const boshqa = (await payload.find({ collection: 'volunteers', where: { and: [{ id: { not_equals: id } }, { certNo: { exists: true } }, { birthDate: { equals: d.birthDate } }] }, limit: 0, depth: 0, pagination: false, overrideAccess: true })).docs.find((x) => birOdam(x, d) && guvohnomaHolati(x, bugunSana()) === 'haqiqiy')
      if (boshqa) return { ok: false, message: `Shu ism va tug‘ilgan sana bilan boshqa volontyor guvohnomasi bor: ${boshqa.certNo}.` }
      const y = await payload.update({ collection: 'volunteers', id, data: { ...(Object.fromEntries(l.map((o) => [o.k, d[o.k] || null])) as Partial<Volunteer>), name: [d.lastName, d.firstName, d.patronymic].join(' '), birthYear: Number(d.birthDate.slice(0, 4)) }, depth: 0, overrideAccess: true })
      await qayd('volunteers', id, 'Guvohnoma ma’lumoti tuzatildi', l.map((o) => `${o.t}: ${o.eski || 'yo‘q'} → ${o.yangi || 'yo‘q'}`).join('; '))
      const chat = typeof y.tgChat === 'number' ? y.tgChat : null
      if (chat)
        after(async () => {
          await xabarBer(chat, tahrirMatni(l, y.certNo!, 'kengash', izoh.trim()))
          if (l.some((o) => o.karta)) await volYubor(y, 'To‘g‘rilangan guvohnomangiz.', true)
        })
      return { ok: true, message: chat ? 'Guvohnoma tuzatildi, volontyorga yuborilmoqda' : 'Guvohnoma tuzatildi. Volontyorda Telegram yo‘q, unga o‘zingiz xabar bering' }
    })
    yangilash()
    return r
  } catch (e) {
    logError('volontyor-tahrir', e)
    return XATO
  }
}

/** Guvohnomani bir yilga uzaytirish: raqami, darajasi va soatlari saqlanadi. Muddati tugashiga bir oy qolganda ochiladi */
export async function volUzaytir(id: number): Promise<R> {
  if (!(await xodim())) return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
      const bugun = bugunSana()
      if (!v?.certNo || v.status !== 'qabul' || guvohnomaHolati(v, bugun) === 'bekor') return { ok: false, message: 'Faqat bekor qilinmagan guvohnoma uzaytiriladi.' }
      const eski = v.certValidUntil ?? bugun
      if (eski > bugunSana(new Date(Date.now() + 30 * 86_400_000))) return { ok: false, message: `Guvohnoma ${nuqtali(eski)} sanasigacha amal qiladi. Uni muddati tugashiga bir oy qolganda uzaytirish mumkin.` }
      // muddati o‘tmagan bo‘lsa, yangi yil eski muddat ustiga qo‘shiladi
      const y = await payload.update({ collection: 'volunteers', id, data: { certValidUntil: volMuddat(eski >= bugun ? bugunSana(new Date(Date.parse(eski) + 86_400_000)) : bugun) }, depth: 0, overrideAccess: true })
      after(() => volYubor(y, `Volontyor guvohnomangiz ${nuqtali(y.certValidUntil)} sanasigacha uzaytirildi.`, true))
      await qayd('volunteers', id, `Guvohnoma ${nuqtali(y.certValidUntil)} sanasigacha uzaytirildi`)
      return { ok: true, message: `Guvohnoma ${nuqtali(y.certValidUntil)} sanasigacha uzaytirildi${y.tgChat ? ', volontyorga yuborilmoqda' : '. Volontyorda Telegram yo‘q'}` }
    })
    yangilash()
    return r
  } catch (e) {
    logError('volontyor-muddat', e)
    return XATO
  }
}

/** Ma’lumoti yetishmaydigan volontyorga to‘ldirish havolasi */
export async function volMalumotSora(id: number): Promise<R> {
  if (!(await xodim())) return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (v?.status !== 'qabul' || !yetishmaydi(v).length) return { ok: false, message: 'So‘rov faqat qabul qilingan va ma’lumoti to‘liq bo‘lmagan volontyorga yuboriladi.' }
  return (await volSora(payload, v)) ? { ok: true, message: 'Volontyorga to‘ldirish havolasi yuborildi' } : { ok: false, message: 'Volontyorda tasdiqlangan Telegram yo‘q. Undan arizani saytda qayta to‘ldirishni so‘rang.' }
}

/** Tadbirda qatnashgan soatini tasdiqlash: daftarchada, QR tekshiruvida va botda ko‘rinadi */
export async function volSoat(id: number, x: { date: string; title: string; task: string; hours: number }): Promise<R> {
  const user = await xodim()
  if (!user) return ruxsat()
  const title = matn(x?.title, 160)
  const task = matn(x?.task, 160)
  const hours = Math.round(Number(x?.hours) * 2) / 2
  if (!isId(id) || typeof x?.date !== 'string' || !sanaTogri(x.date)) return { ok: false, message: 'Tadbir sanasini kiriting.' }
  if (x.date > bugunSana()) return { ok: false, message: 'Sana bugundan keyin bo‘lishi mumkin emas.' }
  if (title.length < 3) return { ok: false, message: 'Tadbir nomini yozing.' }
  if (!(hours >= 0.5 && hours <= SOAT_MAX)) return { ok: false, message: `Soat 0,5 dan ${SOAT_MAX} gacha bo‘lsin.` }
  try {
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (!v?.certNo || guvohnomaHolati(v, bugunSana()) === 'bekor') return { ok: false, message: 'Soat faqat amaldagi guvohnoma egasiga qo‘shiladi.' }
      if (v.hours?.some((h) => h.date === x.date && h.title === title)) return { ok: false, message: 'Bu tadbir shu sana bilan avval qo‘shilgan.' }
      const kun = jamiSoat((v.hours ?? []).filter((h) => h.date === x.date))
      if (kun + hours > SOAT_MAX) return { ok: false, message: 'Bir kunlik soatlar 24 dan oshib ketadi.' }
      const y = await payload.update({ collection: 'volunteers', id, data: { hours: [...(v.hours ?? []), { date: x.date, title, task: task || undefined, hours, by: user.name || user.email }] }, depth: 0, overrideAccess: true })
      const chat = typeof y.tgChat === 'number' ? y.tgChat : null
      const jami = jamiSoat(y.hours)
      if (chat) after(() => xabarBer(chat, `Volontyorlik soatingiz tasdiqlandi.\n\nTadbir: ${title}\nSana: ${nuqtali(x.date)}${task ? `\nVazifa: ${task}` : ''}\nSoat: ${hours}\n\nJami tasdiqlangan soatlaringiz: ${jami}.`, [{ text: 'Volontyor daftarchasi', url: `${SITE}/uz/guvohnoma/${y.certToken}#daftarcha` }]))
      return { ok: true, message: `Soat qo‘shildi, jami: ${jami}` }
    })
    yangilash()
    return r
  } catch (e) {
    logError('volontyor-soat', e)
    return XATO
  }
}

/** Xato qo‘shilgan soatni olib tashlash */
export async function volSoatOchir(id: number, qator: string): Promise<R> {
  if (!(await xodim())) return ruxsat()
  if (!isId(id) || typeof qator !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const payload = await getPayloadClient()
    await birmaBir(async () => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true })
      await payload.update({ collection: 'volunteers', id, data: { hours: (v.hours ?? []).filter((h) => h.id !== qator) }, overrideAccess: true })
    })
    yangilash()
    return { ok: true, message: 'Yozuv olib tashlandi' }
  } catch (e) {
    logError('volontyor-soat', e)
    return XATO
  }
}

/** Guvohnomani bekor qilish (botdan ham olib tashlanadi) yoki tiklash */
export async function volBekor(id: number, bekor: boolean): Promise<R> {
  if (!(await xodim())) return ruxsat()
  if (!isId(id) || typeof bekor !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const payload = await getPayloadClient()
    const r = await birmaBir(async (): Promise<R> => {
      const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
      if (!v?.certNo) return { ok: false, message: 'Guvohnoma berilmagan.' }
      if (!bekor && v.status !== 'qabul') return { ok: false, message: 'Avval volontyorni ro‘yxatga qayta kiriting.' }
      const boshqa = bekor ? null : await volBoshqasi(payload, v)
      if (boshqa) return { ok: false, message: volBorMatni(boshqa) }
      const y = await payload.update({ collection: 'volunteers', id, data: { certRevokedAt: bekor ? new Date().toISOString() : null }, depth: 0, overrideAccess: true })
      after(() => (bekor ? volBekorXabari(y) : volYubor(y, 'Volontyor guvohnomangiz qayta tiklandi.')))
      await qayd('volunteers', id, bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi')
      return { ok: true, message: bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi' }
    })
    yangilash()
    return r
  } catch (e) {
    logError('volontyor-guvohnoma', e)
    return XATO
  }
}
