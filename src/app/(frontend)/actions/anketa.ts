'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { anketaOchir, anketaOl, anketaYoz, birlashtir, maxfiyOzgardi, odamOl, qoralamaSaqla, qoralamaUchun } from '@/lib/anketa/baza'
import { KIM, OTA_YOSHI, ROZILIKLAR } from '@/lib/anketa/maydonlar'
import { moslash, qadamlar, xatolar, yoshi } from '@/lib/anketa/tekshiruv'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { anketaKeldi, kutayotganBosqich } from '@/lib/guvohnoma/bosqich-ber'
import { type Daraja, darajaNomi } from '@/lib/guvohnoma/daraja'
import { anketaAzosi } from '@/lib/anketa/azo'
import { kabinetChat, yangiKirgan } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { telefonNorm } from '@/lib/telefon'
import { guvohnomaYubor } from '@/lib/tgchat/guvohnoma'
import { ustunYoz } from '@/lib/boshqaruv/ustun'

type R = { ok: boolean; message: string; xatolar?: Record<string, string> }
const QAYTA: R = { ok: false, message: 'Kabinetga qayta kiring. Yozganlaringiz saqlangan.' }
const YOPIQ: R = { ok: false, message: 'Anketa hozir ochiq emas.' }
const KOP: R = { ok: false, message: 'Urinishlar soni ko‘p. Birozdan keyin davom eting.' }
const FAYL_MAX = 4 * 1024 * 1024
const FAYL = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf']

/** Yozilganini saqlab borish: tekshiruvsiz, faqat qoralama */
export async function anketaSaqla(javoblar: unknown): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'anketa')) return KOP
  try {
    const x = await anketaAzosi(c.id)
    if (!x) return YOPIQ
    const a = await anketaOl(x.m.id)
    await qoralamaSaqla(x.m.id, x.daraja, qoralamaUchun(a, birlashtir(a, javoblar), await yangiKirgan()))
    return { ok: true, message: 'Saqlandi' }
  } catch (e) {
    logError('anketa-saqla', e)
    return { ok: false, message: 'Saqlanmadi. Internetni tekshiring.' }
  }
}

/** Anketani topshirish: hammasi serverda qayta tekshiriladi. Bosqichi ma’qullangan bo‘lsa, guvohnoma shu zahoti beriladi */
export async function anketaYubor(fd: FormData): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'anketa')) return KOP
  try {
    const x = await anketaAzosi(c.id)
    if (!x) return YOPIQ
    let xom: unknown
    try {
      xom = JSON.parse(String(fd.get('javoblar') ?? ''))
    } catch {
      return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
    }
    const a = await anketaOl(x.m.id)
    const j = birlashtir(a, xom)
    const o = odamOl(x.m)
    const e = xatolar(qadamlar(x.daraja), j, o)
    for (const r of ROZILIKLAR) if (fd.get(r.k) !== 'on') e[r.k] = 'Davom etish uchun belgilang.'
    let ota: string | undefined
    if (yoshi(o.birthDate, o.bugun) < OTA_YOSHI) {
      const ism = toJoriyAlifbo(String(fd.get('otaIsm') ?? '').trim().slice(0, 120))
      const kim = moslash(String(fd.get('otaKim') ?? '').slice(0, 80), KIM)
      const tel = telefonNorm(String(fd.get('otaTel') ?? ''))
      const f = fd.get('otaFayl')
      const fayl = f instanceof File && f.size ? f : null
      // avval biriktirilgan rozilik qayta so‘ralmaydi
      if (fayl || !a?.otaRozilik) {
        if (ism.length < 5) e.otaIsm = 'Familiyasi va ismini yozing.'
        if (!kim) e.otaKim = 'Kimingiz ekanini tanlang.'
        if (!tel) e.otaTel = 'Telefon raqamini to‘liq yozing.'
        if (!fayl) e.otaFayl = 'Imzolangan rozilik suratini biriktiring.'
        else if (!FAYL.includes(fayl.type)) e.otaFayl = 'JPG, PNG, WEBP yoki PDF fayl biriktiring.'
        else if (fayl.size > FAYL_MAX) e.otaFayl = 'Fayl hajmi 4 MB dan oshmasin.'
        else ota = JSON.stringify({ ism, kim, tel, tur: fayl.type, fayl: Buffer.from(await fayl.arrayBuffer()).toString('base64') })
      }
    }
    const yangi = await yangiKirgan()
    if (Object.keys(e).length) {
      await qoralamaSaqla(x.m.id, x.daraja, qoralamaUchun(a, j, yangi))
      return { ok: false, message: 'Belgilangan maydonlarni to‘ldiring.', xatolar: e }
    }
    // topshirilgan anketadagi hujjat va yaqinlari ochiq qolgan qurilmadan almashtirib qo‘yilmasin
    if (a?.toliqAt && (ota || maxfiyOzgardi(a, j)) && !yangi) {
      await qoralamaSaqla(x.m.id, x.daraja, qoralamaUchun(a, j, yangi))
      return { ok: false, message: 'Hujjat va yaqinlaringiz haqidagi o‘zgarish xavfsizlik uchun saqlanmadi, qolgan javoblaringiz saqlangan. Kabinetdan chiqib, qayta kiring va ularni o‘zgartirib, darhol yuboring.' }
    }
    await anketaYoz(x.m.id, x.daraja, j, ota)
    const b = await anketaKeldi(x.m.id)
    if (b) after(b.keyin)
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: b ? `“${darajaNomi(b.daraja)}” bosqichi guvohnomasi Telegram orqali yuborilmoqda.` : 'Ma’lumotlaringiz saqlandi.' }
  } catch (err) {
    logError('anketa-yubor', err)
    return { ok: false, message: 'Yuborib bo‘lmadi. Yozganlaringiz saqlangan, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Rozilik qaytarib olindi: anketa butunlay o‘chiriladi, bosqich “A’zo”ga qaytadi, a’zolik o‘zgarmaydi */
export async function anketaQaytar(): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  try {
    const x = await anketaAzosi(c.id)
    if (!x) return YOPIQ
    if (!(await yangiKirgan())) return { ok: false, message: 'Xavfsizlik uchun kabinetdan chiqib, qayta kiring va anketani darhol o‘chiring.' }
    const yuqori: Daraja | null = x.m.level && x.m.level !== 'azo' ? x.m.level : null
    if (await kutayotganBosqich(x.m.id)) return { ok: false, message: 'Bosqich arizangiz anketani kutmoqda. Arizani bekor qilish uchun Kengashga yozing.' }
    await anketaOchir(x.m.id)
    if (yuqori) {
      await ustunYoz('memberships', x.m.id, 'level', 'azo')
      after(() => guvohnomaYubor(x.m.id, 'Roziligingizni qaytarib oldingiz: anketangiz o‘chirildi. A’zolik guvohnomangiz “A’zo” bosqichida amal qiladi.'))
    }
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: 'Anketangiz o‘chirildi.' }
  } catch (err) {
    logError('anketa-qaytar', err)
    return { ok: false, message: 'O‘chirib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}
