'use server'

import { fakultetAniqla, oxshashMatni } from '@/lib/guvohnoma/nom-mos'
import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { APPEAL_FILE_TYPES } from '@/collections/Appeals'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { KURSLAR, talimTogri, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, type Lavozim, lavozim } from '@/lib/guvohnoma/lavozim'
import { nuqtali, rahbarMuddati, saylanganXatosi } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { ISM, ismJoriy, SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { boshqaGuvohnoma, tahrirSaqla, tahrirTekshir, tahrirXabari } from '@/lib/guvohnoma/tahrir'
import { malumotOl, ozgarishlar } from '@/lib/guvohnoma/tahrir-matn'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { ismShakli, otaIsmi } from '@/lib/ism'
import { isJins, jinsNomi } from '@/lib/shaxs'
import { logError } from '@/lib/log-error'
import { qulfdaYangila } from '@/lib/qulf'
import { rateLimited } from '@/lib/rate-limit'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db } from '@/lib/tgchat/yozish'
import { azoTop } from '@/lib/yetakchi/azolar'
import { ELON_FAYL_MAX, ELON_MAX, ELON_TUGADI, type ElonFayl, elonOch, elonQoldi, elonTarqat, elonYukla } from '@/lib/yetakchi/elon'
import { ijroKengashga, ijroNatija, ijroQaytar, ijroTop, ijroYozish } from '@/lib/yetakchi/ijro'
import { IJRO_MATN, isNatija, NATIJA_MIN } from '@/lib/yetakchi/ijro-matn'
import { type Farq, farqlar, oshaOdam, sahifam, saytdaIsm, saytSaqla, saytTekshir, yaqinOdam } from '@/lib/yetakchi/malumot'
import { type Joy, joyAlmashtir, joyTogri, ozgarishXabari } from '@/lib/yetakchi/orin'
import { sahifaSuratiTayyorla } from '@/lib/yetakchi/sahifa-surati'
import { ozSorovHal } from '@/lib/yetakchi/oz-sorov'
import { jurnal, koordinatorTop, sorovOch } from '@/lib/yetakchi/sorov'
import { asosiyIsm, GUVOHNOMADA, koordinatorTuzat } from '@/lib/yetakchi/tuzatish'
import { holatQoy, javobKut, javobYoli, kengashga, MATN_MAX, suhbatTop, yetakchiYozdi, yozishmaOch } from '@/lib/yetakchi/suhbat'
import { fakultetNomla, tayyorFakultetlar } from '@/lib/yetakchi/fakultet'
import { MALUMOT_TUZATILDI, SHAXS_TUZATILDI } from '@/lib/yetakchi/tarix'
import type { Officer } from '@/payload-types'

type R = { ok: boolean; message: string; id?: number; k?: string }
const xato = (message: string, k?: string): R => ({ ok: false, message, k })
const QAYTA = xato('Kabinetga qayta kiring.')
const KOP = xato('Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
const satr = (x: unknown, max: number) => (typeof x === 'string' ? x.slice(0, max).trim() : '')
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'

/** Har bir amal: sessiya, chegara va xatoni bitta joyda ushlaydi */
async function amal(tur: 'yetakchi-yozish' | 'yetakchi-tahrir', f: (y: Officer) => Promise<R>): Promise<R> {
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return QAYTA
    if (rateLimited(String(y.id), tur)) return KOP
    const r = await f(y)
    if (r.ok) revalidatePath('/[locale]/yetakchi', 'layout')
    return r
  } catch (e) {
    logError('yetakchi-kabinet', e)
    return xato('Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.')
  }
}

const KURS = KURSLAR.flatMap((k) => k.l)
const RASM = ['image/jpeg', 'image/png', 'image/webp']
const FAYL: Record<string, string> = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }

/** Biriktirilgan fayl: yo‘q bo‘lsa — null, yaroqsiz bo‘lsa — xato */
async function faylBuf(f: File) {
  const mime = FAYL[f.name.split('.').pop()?.toLowerCase() ?? '']
  return { data: Buffer.from(await f.arrayBuffer()), nom: f.name.replace(/[^\p{L}\p{N}._ -]/gu, '').slice(-80) || 'fayl', mime, rasm: RASM.includes(mime) }
}
/** Video faqat e’longa biriktiriladi */
const VIDEO: Record<string, string> = { mp4: 'video/mp4', mov: 'video/quicktime' }
async function faylOl(fd: FormData, video = false): Promise<Awaited<ReturnType<typeof faylBuf>> | R | null> {
  const f = fd.get('fayl')
  if (!(f instanceof File) || !f.size) return null
  if (f.size > 10 * 1024 * 1024) return xato('Fayl hajmi 10 MB dan oshmasin.')
  const v = video && VIDEO[f.name.split('.').pop()?.toLowerCase() ?? '']
  if (v) return { ...(await faylBuf(f)), mime: v }
  return FAYL[f.name.split('.').pop()?.toLowerCase() ?? ''] ? faylBuf(f) : xato(`Rasm, ${video ? 'video (MP4), ' : ''}PDF, Word yoki Excel fayl yuboring.`)
}

/** A’zoga xabar: mavjud suhbatga (thread) yoki a’zolar ro‘yxatidan (azo) */
export async function xabarYoz(fd: FormData): Promise<R> {
  return amal('yetakchi-yozish', async (y) => {
    const text = satr(fd.get('matn'), MATN_MAX + 1)
    if (text.length > MATN_MAX) return xato(`Xabar ${MATN_MAX} belgidan oshmasin.`)
    const f = await faylOl(fd)
    if (f && 'ok' in f) return f
    const yangiFayl = f ?? undefined
    if (!text && !yangiFayl) return xato('Xabar matnini yozing.')
    let t = Number(fd.get('suhbat')) ? await suhbatTop(y, Number(fd.get('suhbat'))) : null
    if (!t) {
      const a = await azoTop(y.place, Number(fd.get('azo')))
      if (!a) return xato('A’zo topilmadi.')
      if (rateLimited(String(y.id), 'yetakchi-yangi')) return KOP
      t = await yozishmaOch(y, a)
      if (!t) return xato('Bu a’zoga yozib bo‘lmaydi: Telegrami ulanmagan.')
    }
    if (t.status === 'kengashda') return xato('Bu murojaat Kengashga uzatilgan, unga Kengash javob beradi.')
    const r = await yetakchiYozdi(y, t, { text, yangiFayl })
    if (r.yopiq) return xato('Yuborilmadi: bu odam endi tashkilotingizning amaldagi a’zosi emas yoki Telegram hisobini almashtirgan.')
    return r.ok ? { ok: true, message: 'Yuborildi', id: t.id } : { ok: false, message: 'Xabar saqlandi, lekin yetkazilmadi: a’zo botni to‘xtatib qo‘ygan bo‘lishi mumkin.', id: t.id }
  })
}

export async function murojaatHolati(id: number, status: 'yopildi' | 'jarayonda', natijaIn = ''): Promise<R> {
  if (status !== 'yopildi' && status !== 'jarayonda') return xato('Noto‘g‘ri so‘rov.')
  return amal('yetakchi-yozish', async (y) => {
    const t = await suhbatTop(y, id)
    if (!t || t.kind !== 'murojaat') return xato('Murojaat topilmadi.')
    const natija = satr(natijaIn, 1500)
    if (status === 'yopildi' && natija.length < 10) return xato('Natijani yozing: nima qilindi va qanday javob berildi.')
    if (!(await holatQoy(y, t, status, natija))) return xato('Murojaat holati shu orada o‘zgargan.')
    return { ok: true, message: status === 'yopildi' ? 'Hal qilindi deb belgilandi, a’zoga xabar berildi.' : 'Murojaat qayta ochildi.' }
  })
}

/** Kengashdan kelgan murojaat bo‘yicha amal: murojaatchiga xabar, Kengashga izoh, natija yoki qaytarish */
export async function ijroAmal(fd: FormData): Promise<R> {
  return amal('yetakchi-yozish', async (y) => {
    const a = await ijroTop(y, Number(fd.get('id')))
    if (!a) return xato('Murojaat topilmadi yoki uni Kengash o‘ziga olgan.')
    const text = satr(fd.get('matn'), IJRO_MATN + 1)
    if (text.length > IJRO_MATN) return xato(`Matn ${IJRO_MATN} belgidan oshmasin.`)
    const tur = fd.get('amal')
    if (tur === 'izoh') return text.length < 2 ? xato('Izohni yozing.') : ijroKengashga(y, a, text)
    if (tur === 'qaytar') return text.length < 10 ? xato('Qaytarish sababini to‘liqroq yozing.') : ijroQaytar(y, a, text)
    const f = await faylOl(fd)
    if (f && 'ok' in f) return f
    if (f && !APPEAL_FILE_TYPES.includes(f.mime)) return xato('Rasm, PDF yoki Word fayl biriktiring.')
    if (tur === 'xabar') return text.length < 2 && !f ? xato('Xabar matnini yozing.') : ijroYozish(y, a, { text, yangiFayl: f ?? undefined })
    const natija = fd.get('natija')
    if (tur !== 'natija' || !isNatija(natija)) return xato('Natija turini tanlang.')
    if (text.length < NATIJA_MIN) return xato('Natijani to‘liqroq yozing: nima qilindi, kim bilan gaplashildi, nima natija bo‘ldi.')
    return ijroNatija(y, a, natija, text, f ?? undefined)
  })
}

export async function kengashgaUzat(id: number, izoh: string): Promise<R> {
  return amal('yetakchi-yozish', async (y) => {
    const t = await suhbatTop(y, id)
    // oddiy yozishma uzatilsa, yetakchi va a’zo boshqa yozisholmay qolar edi
    if (t && t.kind !== 'murojaat') return xato('Kengashga faqat murojaat uzatiladi.')
    return t ? kengashga(y, t, satr(izoh, 500)) : xato('Suhbat topilmadi.')
  })
}

/** Hamma a’zo va koordinatorlarga e’lon: kuniga uchtagacha, xohlasa bitta fayl bilan */
export async function elonYubor(fd: FormData): Promise<R> {
  return amal('yetakchi-yozish', async (y) => {
    const text = satr(fd.get('matn'), ELON_MAX + 1)
    const f = await faylOl(fd, true)
    if (f && 'ok' in f) return f
    if (!f && text.length < 10) return xato('E’lon matnini to‘liqroq yozing.')
    if (text.length > (f ? ELON_FAYL_MAX : ELON_MAX)) return xato(f ? `Fayl bilan yuborilganda matn ${ELON_FAYL_MAX} belgidan oshmasin.` : `E’lon ${ELON_MAX} belgidan oshmasin.`)
    if (!(await elonQoldi(y))) return xato(ELON_TUGADI)
    let fayl: ElonFayl | null = null
    if (f) {
      const c = y.tgChat && typeof y.tgChat === 'object' ? y.tgChat : await (await db()).findByID({ collection: 'tg-chats', id: y.tgChat ?? 0, depth: 0, overrideAccess: true, disableErrors: true })
      if (!c) return xato('Telegram hisobingiz topilmadi.')
      try {
        fayl = await elonYukla(y, c.chatId, text, f)
      } catch (e) {
        logError('yetakchi-elon-yuklash', e)
        return xato('E’lon yuborilmadi: Telegram bu faylni qabul qilmadi yoki aloqa uzildi. Botni to‘xtatib qo‘ymaganingizni tekshirib, qayta urinib ko‘ring.')
      }
    }
    const e = await elonOch(y, text, fayl)
    if (!e) return xato(ELON_TUGADI)
    after(() => elonTarqat(e.id))
    return { ok: true, message: `E’lon yuborilmoqda: ${e.total ?? 0} kishi.` }
  })
}

/* ---------- Ma’lumotlarim ---------- */

/** Saytdagi sahifa: darhol yangilanadi va jurnalga yoziladi */
export async function sahifaSaqla(x: Record<string, unknown>): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const s = await sahifam(y)
    if (!s?.ozimniki) return xato('Saytdagi sahifa hali Sizga biriktirilmagan.')
    const r = saytTekshir(x ?? {})
    if ('xato' in r) return xato(r.xato, r.k)
    const f = farqlar(s.m, r.m)
    if (!f.length) return xato('Hech narsa o‘zgarmadi.')
    await saytSaqla(s.ottId, r.m)
    await jurnal(y, y, 'sahifa', f)
    return { ok: true, message: 'Saqlandi. Saytdagi sahifangiz yangilandi.' }
  })
}

async function suratOl(fd: FormData): Promise<{ surat: Buffer } | R> {
  const f = fd.get('surat')
  if (!(f instanceof File) || !f.size) return xato('Suratni tanlang.')
  if (f.size > SURAT_MAX) return xato('Surat hajmi 8 MB dan oshmasin.')
  if (suratNavbatiTola()) return xato('Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.')
  const r = await navbatda(() => suratTayyorla(f), 'surat')
  return 'xato' in r ? xato(r.xato) : r
}

/** Yoshlar kengashi sahifasidagi ijodiy surat: o‘ziniki — OTT yozuvida, koordinatorniki — alohida maydonda. Guvohnomadagi surat o‘zgarmaydi */
export async function sahifadaSurat(id: number, fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const f = fd.get('surat')
    if (!(f instanceof File) || !f.size) return xato('Suratni tanlang.')
    if (f.size > SURAT_MAX) return xato('Surat hajmi 8 MB dan oshmasin.')
    // yetakchining saytdagi asosiy suratini faqat Kengash qo‘yadi (boshqaruv paneli): kabinetdan u almashmaydi
    if (id === y.id) return xato('Saytdagi suratingizni Kengash qo‘yadi. Almashtirish kerak bo‘lsa, Kengashga yozing.')
    const o = await koordinatorTop(y, id)
    if (!o?.publish) return xato(o ? 'Koordinator saytda ko‘rsatishga rozilik bermagan.' : 'Koordinator topilmadi.')
    if (suratNavbatiTola()) return xato('Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.')
    const r = await navbatda(() => sahifaSuratiTayyorla(f), 'surat')
    if ('xato' in r) return xato(r.xato)
    const yozuv: Farq[] = [{ k: 'surat', t: 'Saytdagi surat', eski: '', yangi: 'Yangi surat qo‘yildi' }]
    const payload = await db()
    const yangi = (await payload.create({ collection: 'membership-photos', data: {}, file: { data: r.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: r.surat.length }, overrideAccess: true })).id
    if (!(await koordinatorSurati(o, yangi))) {
      await payload.delete({ collection: 'membership-photos', id: yangi, overrideAccess: true }).catch(() => null)
      return xato('Koordinator guvohnomasi shu orada o‘zgardi. Sahifani yangilang.')
    }
    await jurnal(y, o, 'koordinator', yozuv)
    if (typeof o.tgChat === 'number') {
      const chat = o.tgChat
      after(async () => {
        const yol = await javobYoli(y, chat)
        const matn = `Yoshlar yetakchingiz ${y.name} yoshlar kengashi sahifasidagi suratingizni almashtirdi. Guvohnomangizdagi surat o‘zgarmadi.\n\n${yol?.gap ?? 'Xato bo‘lsa, shu yerga yozing.'}`
        await xabarBer(chat, matn)
        await javobKut(yol, 'Saytdagi surat almashtirildi', matn)
      })
    }
    revalidatePath(KENGASH, 'page')
    return { ok: true, message: 'Surat saytga qo‘yildi.' }
  })
}

/** Koordinatorning sahifadagi suratini almashtiradi (`null` — guvohnomadagisiga qaytaradi), eskisini o‘chiradi */
async function koordinatorSurati(o: Officer, yangi: number | null): Promise<boolean> {
  const ok = await qulfdaYangila('officers', o.id, { pagePhoto: yangi }, sql`"status" = 'qabul' AND "cert_revoked_at" IS NULL AND "publish"`)
  if (ok && typeof o.pagePhoto === 'number') await (await db()).delete({ collection: 'membership-photos', id: o.pagePhoto, overrideAccess: true }).catch(() => null)
  return ok
}

export async function sahifaSuratiQaytar(id: number): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const o = await koordinatorTop(y, id)
    if (!o?.pagePhoto) return xato('Bu yerda almashtirilgan surat yo‘q.')
    if (!(await koordinatorSurati(o, null))) return xato('Koordinator guvohnomasi shu orada o‘zgardi. Sahifani yangilang.')
    await jurnal(y, o, 'koordinator', [{ k: 'surat', t: 'Saytdagi surat', eski: '', yangi: 'Rasmiy suratga qaytarildi' }])
    revalidatePath(KENGASH, 'page')
    return { ok: true, message: 'Rasmiy surat qaytarildi.' }
  })
}

/** Saytdagi sahifa avvalgi yetakchi nomida qolgan: Kengash tasdiqlagach, shu yetakchiga o‘tadi */
export async function sahifaSora(): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const s = await sahifam(y)
    if (!s || s.ozimniki) return xato('So‘rov kerak emas.')
    return (await sorovOch(y, y, 'biriktirish', [{ k: 'sahifa', t: 'Saytdagi sahifa', eski: s.ism || 'Yetakchi ko‘rsatilmagan', yangi: y.name }])) ? { ok: true, message: 'So‘rov Kengashga yuborildi.' } : xato('Avvalgi so‘rovingiz hali ko‘rib chiqilmagan.')
  })
}

const bir = (s: string) => s.replace(/\s+/g, ' ').trim()
function ismOl(fd: FormData, jins: string | null | undefined): { familiya: string; ism: string; ota: string } | R {
  const [familiya, ism, ota] = ['familiya', 'ism', 'ota'].map((k) => ismShakli(ismJoriy(satr(fd.get(k), 60))))
  if (!ISM.test(familiya)) return xato('Familiyani lotin yozuvida kiriting.', 'familiya')
  if (!ISM.test(ism)) return xato('Ismni lotin yozuvida kiriting.', 'ism')
  if (!ota) return { familiya, ism, ota }
  const t = otaIsmi(ota, isJins(jins) ? jins : null) // “o‘g‘li” yoki “qizi” yozilmagan bo‘lsa, qo‘shiladi
  if (!ISM.test(t.nom)) return xato('Otasining ismini lotin yozuvida kiriting.', 'ota')
  return t.xato ? xato(t.xato, 'ota') : { familiya, ism, ota: t.nom }
}
const farq = (l: [string, string, string | null | undefined, string][]): Farq[] => l.filter(([, , a, b]) => bir(a ?? '') !== bir(b)).map(([k, t, a, b]) => ({ k, t, eski: a ?? '', yangi: b }))

/** Jurnal va xabarda sanalar 21.09.2023 ko‘rinishida */
const sanaliq = (l: Farq[]): Farq[] => l.map((d) => (d.k === 'appointedAt' || d.k === 'certValidUntil' ? { ...d, eski: nuqtali(d.eski), yangi: nuqtali(d.yangi) } : d))

/** Shakldagi yangi surat: tanlanmagan bo‘lsa — null */
async function suratQoy(fd: FormData): Promise<number | null | R> {
  const f = fd.get('surat')
  if (!(f instanceof File) || !f.size) return null
  const r = await suratOl(fd)
  if (!('surat' in r)) return r
  return (await (await db()).create({ collection: 'membership-photos', data: {}, file: { data: r.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: r.surat.length }, overrideAccess: true })).id
}
const suratOlib = async (id: number | null) => void (id && (await (await db()).delete({ collection: 'membership-photos', id, overrideAccess: true }).catch((e) => logError('surat', e))))

/**
 * Yetakchi guvohnomasidagi o‘z ma’lumotini o‘zi to‘g‘rilaydi, darhol kuchga kiradi. Ikki narsa Kengash qarori bilan qoladi:
 * boshqa OTTga o‘tish va guvohnomani butunlay boshqa odam nomiga yozish — bular tuzatish emas, vakolat berish.
 */
export async function ozimSaqla(fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const jins = satr(fd.get('jins'), 10) || y.gender
    const i = ismOl(fd, jins)
    if ('ok' in i) return i
    const course = satr(fd.get('kurs'), 80)
    const major = toJoriyAlifbo(bir(satr(fd.get('talim'), 100)))
    if (course && course !== y.course && !KURS.includes(course)) return xato('Kursni ro‘yxatdan tanlang.', 'kurs')
    if (major && major !== y.major && !talimTogri(major)) return xato('Ta’lim yo‘nalishini lotin harflarida yozing.', 'talim')
    const ism = [i.familiya, i.ism, i.ota].filter(Boolean).join(' ')
    if (ism !== y.name && !yaqinOdam(asosiyIsm(y), { lastName: i.familiya, firstName: i.ism })) return xato('Yangi ism Kengash tasdiqlagan ismdan juda farq qiladi. Yetakchi almashgan bo‘lsa, yangi yetakchi saytda o‘zi ariza beradi. O‘zingizning ismingiz bo‘lsa, Kengashga yozing.', 'ism')
    const sana = satr(fd.get('saylangan'), 10) || y.appointedAt
    const sx = sana === y.appointedAt ? null : saylanganXatosi(y.post, sana)
    if (sx) return xato(sx, 'saylangan')
    // yetakchi o‘z vakolatini o‘zi uzaytira olmaydi: muddat faqat qisqarishi mumkin, uzaytirishni Kengash paneldan qiladi
    const hisob = rahbarMuddati(y.post, sana)
    const muddat = sana === y.appointedAt || !y.certValidUntil || hisob > y.certValidUntil ? (y.certValidUntil ?? '') : hisob
    const l = farq([['lastName', 'Familiyasi', y.lastName, i.familiya], ['firstName', 'Ismi', y.firstName, i.ism], ['patronymic', 'Otasining ismi', y.patronymic, i.ota], ['course', 'Kursi', y.course, course], ['major', 'Ta’lim yo‘nalishi', y.major, major], ['appointedAt', 'Saylangan sana', y.appointedAt, sana], ['certValidUntil', 'Amal qilish muddati', y.certValidUntil, muddat]])
    const jinsi = isJins(jins) && jins !== y.gender ? jins : null
    const photo = await suratQoy(fd)
    if (photo && typeof photo === 'object') return photo
    if (!l.length && !photo && !jinsi) return xato('Hech narsa o‘zgarmadi.')
    // sessiyadagi yozuv suratini obyekt qilib beradi: raqamiga keltiriladi
    const o = { ...y, photo: typeof y.photo === 'object' ? (y.photo?.id ?? null) : y.photo, tgChat: typeof y.tgChat === 'object' ? (y.tgChat?.id ?? null) : y.tgChat } as Officer
    const r = await koordinatorTuzat(o, { ...Object.fromEntries(l.map((d) => [d.k, d.yangi])), ...(jinsi && { gender: jinsi }), ...(photo && { photo }) })
    if (!r.ok) return (await suratOlib(photo), xato(r.xato ?? 'Ma’lumot shu orada o‘zgardi. Sahifani yangilang.'))
    const yozuv: Farq[] = [...sanaliq(l), ...(jinsi ? [{ k: 'gender', t: 'Jinsi', eski: jinsNomi(y.gender), yangi: jinsNomi(jinsi) }] : []), ...(photo ? [{ k: 'photo', t: 'Guvohnomadagi surat', eski: '', yangi: 'Yangi surat qo‘yildi' }] : [])]
    await jurnal(y, o, 'yetakchi', yozuv, photo && typeof o.photo === 'number' ? o.photo : undefined)
    if (ism !== y.name) await saytdaIsm(y, ism).catch((e) => logError('yetakchi-kabinet', e))
    revalidatePath(KENGASH, 'page')
    const guvohnoma = yozuv.some((d) => GUVOHNOMADA.includes(d.k))
    if (guvohnoma && typeof o.tgChat === 'number') {
      const chat = o.tgChat
      after(async () => {
        await guvohnomaOchir(chat, o.certNo!, 'yangilandi')
        await guvohnomaYubor(o.id, 'Ma’lumotlaringiz yangilandi. Guvohnoma raqamingiz o‘zgarmadi.', 'rahbar')
      })
    }
    return { ok: true, message: guvohnoma ? 'Saqlandi. Yangilangan guvohnomangiz Telegramga yuborildi.' : 'Saqlandi.' }
  })
}

/** Boshqa oliy ta’lim tashkilotiga o‘tish: Kengash tasdig‘iga yuboriladi */
export async function ottSora(fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const place = satr(fd.get('ott'), 200)
    if (!(await kengashOttlari()).includes(place)) return xato('Oliy ta’lim tashkilotini ro‘yxatdan tanlang.', 'ott')
    if (place === y.place) return xato('Hech narsa o‘zgarmadi.')
    return (await sorovOch(y, y, 'yetakchi', [{ k: 'place', t: 'Oliy ta’lim tashkiloti', eski: y.place, yangi: place }], { note: satr(fd.get('izoh'), 500) })) ? { ok: true, message: 'So‘rov Kengashga yuborildi. Natijasi Telegramga keladi.' } : xato('Avvalgi so‘rovingiz hali ko‘rib chiqilmagan.')
  })
}

/* ---------- A’zolar ---------- */


/**
 * O‘z tashkiloti a’zosining guvohnomasidagi xatoni yetakchi tuzatadi: raqami va bosqichi o‘zgarmaydi, a’zoga nima o‘zgargani
 * botda aytiladi, Kengash tarixda ko‘radi. O‘qish joyi bu yerda o‘zgarmaydi: a’zo boshqa tashkilotga o‘tib ketgan bo‘lar edi.
 */
export async function azoSaqla(id: number, korilgan: string, fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    if (!(await azoTop(y.place, id))) return xato('A’zo topilmadi.')
    const k = (n: string, max = 60) => satr(fd.get(n), max)
    const payload = await db()
    const photo = await suratQoy(fd)
    if (photo && typeof photo === 'object') return photo
    let saqlandi = false
    try {
      return await birmaBir(async (): Promise<R> => {
        const m = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
        if (!m?.certNo || m.place !== y.place || m.updatedAt !== korilgan) return xato('Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qaytadan tuzating.')
        const eski = malumotOl(m)
        const t = await tahrirTekshir({ ...eski, email: '', lastName: k('familiya'), firstName: k('ism'), patronymic: k('ota'), birthDate: k('tugilgan', 10), gender: k('jins', 10), citizenship: k('fuqarolik', 20) }, false, m.tgChat)
        if ('xato' in t) return xato(t.xato)
        const d = { ...t.data, email: eski.email, place: eski.place, region: eski.region, band: eski.band }
        const yoz = (amali: string, izoh: string) => payload.create({ collection: 'xodim-jurnali', data: { tur: 'memberships', yozuv: id, amal: amali, izoh: izoh.slice(0, 500), kim: `Yetakchi: ${y.name}` }, overrideAccess: true }).catch((e) => logError('xodim-jurnali', e))
        const kim = ozgarishlar(eski, d).filter((o) => ['lastName', 'firstName', 'birthDate'].includes(o.k))
        if (kim.length) {
          if (!oshaOdam(eski, d)) return xato('Bu tuzatish emas, guvohnomani boshqa odam nomiga yozish bo‘ladi. A’zo o‘zgarishni o‘z kabinetidan Kengash tasdig‘iga yuborsin.')
          // bitta a’zoning ismi yoki sanasini yetakchi ko‘pi bilan ikki marta tuzatadi, ikkinchisi faqat imlo bo‘lishi mumkin: oz-ozdan boshqa odamga o‘tib ketmaydi
          const oldin = await payload.count({ collection: 'xodim-jurnali', where: { and: [{ tur: { equals: 'memberships' } }, { yozuv: { equals: id } }, { amal: { equals: SHAXS_TUZATILDI } }] }, overrideAccess: true })
          if (oldin.totalDocs >= 2 || (oldin.totalDocs && (d.birthDate !== eski.birthDate || !yaqinOdam(m, d)))) return xato('Bu a’zoning ismi yoki tug‘ilgan sanasi avval ham tuzatilgan. Bu o‘zgarishni a’zo o‘z kabinetidan Kengash tasdig‘iga yuborsin.')
          const boshqa = await boshqaGuvohnoma(payload, id, d)
          if (boshqa) {
            // boshqa tashkilot a’zosining raqami yetakchiga aytilmaydi, xodim uni tarixda ko‘radi
            await yoz('Yetakchining tuzatishi to‘xtatildi', `Shu ism va tug‘ilgan sana bilan boshqa guvohnoma bor: ${boshqa.certNo}`)
            return xato('Bu o‘zgarishni saqlab bo‘lmadi. Kengashga yozing, xodim tekshirib beradi.')
          }
        }
        const l = await tahrirSaqla(payload, m, d)
        if (photo) await payload.update({ collection: 'memberships', id, data: { photo }, overrideAccess: true })
        if (!l.length && !photo) return xato('Hech narsa o‘zgarmadi.')
        saqlandi = true
        const surat = photo ? `Surat almashtirildi${typeof m.photo === 'number' ? ` (avvalgisi № ${m.photo})` : ''}` : ''
        await yoz(kim.length ? SHAXS_TUZATILDI : MALUMOT_TUZATILDI, [...l.map((o) => `${o.t}: ${o.eski || 'yo‘q'} → ${o.yangi || 'yo‘q'}`), surat].filter(Boolean).join('; '))
        after(() => tahrirXabari(m, l, 'yetakchi', '', !!photo || l.some((o) => o.karta), y))
        return { ok: true, message: m.tgChat ? 'Saqlandi. Yangilangan guvohnoma a’zoning Telegramiga yuborildi.' : 'Saqlandi. A’zoning Telegrami ulanmagan, unga o‘zingiz xabar bering.' }
      })
    } finally {
      if (!saqlandi) await suratOlib(photo as number | null)
    }
  })
}

/* ---------- Koordinatorlar ---------- */

const BOSHQA_ODAM = 'Yangi ism guvohnomadagidan juda farq qiladi, bu yerda faqat imlo xatosi tuzatiladi. Koordinator almashgan bo‘lsa, yangi koordinator saytda o‘zi ariza beradi, avvalgisini esa ro‘yxatdan chiqaring. Familiyasi rasman o‘zgargan bo‘lsa, Kengashga yozing.'

/** Fakultet nomi tayyor ro‘yxat bilan solishtiriladi: imlosi bir oz farq qilsa, avval o‘sha nom taklif qilinadi */
async function joyOl(y: Officer, fd: FormData, eski: Lavozim): Promise<Joy & { oxshash?: string }> {
  const xom = toJoriyAlifbo(bir(satr(fd.get('fakultet'), FAKULTET_MAX + 1)))
  const f = xom ? fakultetAniqla(xom, await tayyorFakultetlar(y.place), fd.get('fakultetAniq') === 'on') : { nom: '' }
  return { post: (satr(fd.get('tur'), 20) || eski) as Lavozim, direction: yonalishNomi(toJoriyAlifbo(bir(satr(fd.get('yonalish'), FAKULTET_MAX + 1)))), faculty: 'nom' in f ? f.nom : xom, ...('oxshash' in f && { oxshash: f.oxshash }) }
}
/** Fakultet nomini bir marta tuzatish: undagi hamma koordinatorda o‘zgaradi */
export async function fakultetNominiTuzat(eski: string, yangi: string): Promise<R> {
  return amal('yetakchi-tahrir', (y) => fakultetNomla(y, satr(eski, 200), toJoriyAlifbo(bir(satr(yangi, FAKULTET_MAX + 1))), after))
}
/** Guvohnoma berilgunga qadar: arizaning darajasi, yo‘nalishi va fakulteti */
export async function arizaJoyiSaqla(id: number, fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const j = await joyOl(y, fd, 'yonalish')
    return j.oxshash && j.post !== 'yonalish' ? xato(oxshashMatni(j.oxshash), 'fakultet') : joyAlmashtir(y, id, j, after)
  })
}

/** Koordinatorning ma’lumotini yetakchi o‘zi tahrirlaydi, darhol kuchga kiradi. Ism va familiyada faqat imlo xatosi tuzatiladi: guvohnoma boshqa odam nomiga o‘tmaydi (2027-01-01 qarori). Guvohnomada yozilgani o‘zgarsa, shu raqam bilan yangisi egasiga yuboriladi */
export async function koordinatorSaqla(id: number, fd: FormData): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const o = await koordinatorTop(y, id)
    if (!o) return xato('Koordinator topilmadi.')
    const jins = satr(fd.get('jins'), 10) || o.gender
    const i = ismOl(fd, jins)
    if ('ok' in i) return i
    if ((i.familiya !== o.lastName || i.ism !== o.firstName) && !yaqinOdam(asosiyIsm(o), { lastName: i.familiya, firstName: i.ism })) return xato(BOSHQA_ODAM, 'ism')
    const course = satr(fd.get('kurs'), 80)
    const major = toJoriyAlifbo(bir(satr(fd.get('talim'), 100)))
    if (course && !KURS.includes(course)) return xato('Kursni ro‘yxatdan tanlang.', 'kurs')
    if (major && !talimTogri(major)) return xato('Ta’lim yo‘nalishini lotin harflarida yozing.', 'talim')
    const xom = await joyOl(y, fd, o.post)
    if (xom.oxshash && xom.post !== 'yonalish' && xom.faculty !== o.faculty) return xato(oxshashMatni(xom.oxshash), 'fakultet')
    // eski yozuvdagi yo‘nalish nomi o‘zgartirilmagan bo‘lsa, qayta tekshirilmaydi
    const eskicha = xom.post === o.post && o.post === 'yonalish' && xom.direction === (o.direction ?? '')
    const joy = eskicha ? { j: { ...xom, faculty: '' } } : joyTogri(xom)
    if ('xato' in joy) return xato(joy.xato, joy.k)
    const { post, direction, faculty } = joy.j

    const sana = satr(fd.get('saylangan'), 10)
    // muddat saylangan sanadan hisoblanadi: o‘tib ketgan bo‘lsa, guvohnoma shu zahoti kuchini yo‘qotar edi
    const sx = sana === o.appointedAt ? null : saylanganXatosi(post, sana)
    if (sx) return xato(sx, 'saylangan')
    const muddat = sana === o.appointedAt ? (o.certValidUntil ?? '') : rahbarMuddati(post, sana)

    type Q = [string, string, string | null | undefined, string]
    const l = farq([
      ['lastName', 'Familiyasi', o.lastName, i.familiya],
      ['firstName', 'Ismi', o.firstName, i.ism],
      ['patronymic', 'Otasining ismi', o.patronymic, i.ota],
      ['course', 'Kursi', o.course, course],
      ['major', 'Ta’lim yo‘nalishi', o.major, major],
      ...([['direction', 'Yo‘nalishi', o.direction, direction], ['faculty', 'Fakulteti', o.faculty, faculty]] as Q[]),
      ['appointedAt', 'Saylangan sana', o.appointedAt, sana],
      ['certValidUntil', 'Amal qilish muddati', o.certValidUntil, muddat],
    ])
    const payload = await db()
    const f = fd.get('surat')
    let photo: number | undefined
    if (f instanceof File && f.size) {
      const r = await suratOl(fd)
      if (!('surat' in r)) return r
      photo = (await payload.create({ collection: 'membership-photos', data: {}, file: { data: r.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: r.surat.length }, overrideAccess: true })).id
    }
    const jinsi = isJins(jins) && jins !== o.gender ? jins : null
    const turi = post !== o.post
    if (!l.length && !photo && !jinsi && !turi) return xato('Hech narsa o‘zgarmadi.')
    const r = await koordinatorTuzat(o, { ...Object.fromEntries(l.map((d) => [d.k, d.yangi])), ...(jinsi && { gender: jinsi }), ...(turi && { post }), ...(photo && { photo }) })
    if (!r.ok) {
      if (photo) await payload.delete({ collection: 'membership-photos', id: photo, overrideAccess: true }).catch(() => null)
      return r.xato ? xato(r.xato) : xato('Koordinator ma’lumoti shu orada o‘zgardi. Sahifani yangilang.')
    }
    // jurnalda eski qiymatlar va almashtirilgan surat qoladi: Kengash kim nimani o‘zgartirganini ko‘radi
    const yozuv: Farq[] = [
      ...(turi ? [{ k: 'post', t: 'Faoliyat turi', eski: lavozim(o.post).t as string, yangi: lavozim(post).t as string }] : []),
      ...sanaliq(l),
      ...(jinsi ? [{ k: 'gender', t: 'Jinsi', eski: jinsNomi(o.gender), yangi: jinsNomi(jinsi) }] : []),
      ...(photo ? [{ k: 'photo', t: 'Guvohnomadagi surat', eski: '', yangi: 'Yangi surat qo‘yildi' }] : []),
    ]
    await jurnal(y, o, 'koordinator', [...yozuv, ...(turi ? [{ k: 'certNo', t: 'Guvohnoma raqami', eski: o.certNo!, yangi: r.raqam }] : [])], photo && typeof o.photo === 'number' ? o.photo : undefined)
    revalidatePath(KENGASH, 'page')
    const guvohnoma = yozuv.some((d) => GUVOHNOMADA.includes(d.k))
    // odam o‘zi haqidagi ma’lumot kim tomonidan o‘zgartirilganini biladi; guvohnomadagi ma’lumot o‘zgarsa, shu raqam bilan yangisi yuboriladi
    after(() => ozgarishXabari(y, o, yozuv, guvohnoma, r.raqam))
    const yangiRaqam = turi ? ` Yangi raqami: ${r.raqam}.` : ''
    return { ok: true, message: !guvohnoma ? 'Saqlandi.' : typeof o.tgChat === 'number' ? `Saqlandi. Yangilangan guvohnoma koordinatorning Telegramiga yuborildi.${yangiRaqam}` : `Saqlandi, guvohnoma yangilandi.${yangiRaqam} Koordinatorning Telegrami ulanmagan, unga xabar bormadi.` }
  })
}

/** Koordinator o‘zi so‘ragan to‘g‘rilashga yetakchining qarori */
export async function ozSorovQaror(id: number, ha: boolean, sababIn: string): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const sabab = bir(satr(sababIn, 300))
    if (ha !== true && sabab.length < 5) return xato('Sababini yozing: u koordinatorga yuboriladi.')
    const { keyin, ...r } = await ozSorovHal(y, id, ha === true, sabab)
    if (keyin) after(keyin)
    if (r.ok) revalidatePath(KENGASH, 'page')
    return r
  })
}

export async function koordinatorChiqar(id: number, sabab: string): Promise<R> {
  return amal('yetakchi-tahrir', async (y) => {
    const o = await koordinatorTop(y, id)
    if (!o) return xato('Koordinator topilmadi.')
    const s = satr(sabab, 500)
    if (s.length < 5) return xato('Sababini yozing.')
    return (await sorovOch(y, o, 'chiqarish', [{ k: 'chiqarish', t: 'Guvohnoma', eski: o.certNo ?? '', yangi: 'Bekor qilish' }], { note: s })) ? { ok: true, message: 'So‘rov Kengashga yuborildi.' } : xato('Bu koordinator bo‘yicha avvalgi so‘rov hali ko‘rib chiqilmagan.')
  })
}
