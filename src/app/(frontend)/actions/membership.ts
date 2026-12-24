'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { FUQAROLIK, type Fuqarolik } from '@/lib/guvohnoma/daraja'
import { amalQilishMuddati, bugunSana, sanaTogri, yosh } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { yangiKod, yangiRaqam, yangiToken } from '@/lib/guvohnoma/raqam'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaYubor } from '@/lib/tgchat/guvohnoma'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

export type MemberField = 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'citizenship' | 'phone' | 'email' | 'place' | 'telegram' | 'photo' | 'agree' | 'consent'
export type MemberState = {
  ok: boolean
  message: string
  errors?: Partial<Record<MemberField, string>>
  /** a’zoning shaxsiy sahifasi kaliti: /guvohnoma/{token} */
  token?: string
}

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
/** Ism faqat lotin yozuvida (guvohnoma lotin alifbosida): harflar, tutuq belgisi, defis va bo‘sh joy */
const ISM = /^(?=.*[A-Za-z\u00C0-\u024F])[A-Za-z\u00C0-\u024F'`´‘’ʻʼ -]{2,50}$/
const SURAT_MAX = 8 * 1024 * 1024

/** Surat 3×4 nisbatga qirqiladi, burilishi to‘g‘rilanadi, EXIF (joylashuv, qurilma) tashlab yuboriladi */
async function suratTayyorla(f: File): Promise<Buffer | null> {
  try {
    const im = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 50_000_000 })
    const m = await im.metadata()
    if (!['jpeg', 'png', 'webp'].includes(m.format ?? '') || Math.min(m.width ?? 0, m.height ?? 0) < 300) return null
    // juda cho‘zilgan rasm 3×4 suratga yaramaydi va ochilganda kichraymaydi (xotira)
    if (Math.max(m.width ?? 0, m.height ?? 0) > 3 * Math.min(m.width ?? 0, m.height ?? 0)) return null
    // oddiy JPEG kichraytirib ochiladi (telefon kamerasi — 50 MP gacha); progressiv yoki 4 kanalli JPEG, PNG va WEBP
    // xotiraga to‘liq yoyiladi — 16 MP gacha
    if ((m.format !== 'jpeg' || m.isProgressive || (m.channels ?? 3) > 3) && (m.width ?? 0) * (m.height ?? 0) > 16_000_000) return null
    return await im.rotate().resize(600, 800, { fit: 'cover' }).flatten({ background: '#fff' }).jpeg({ quality: 90 }).toBuffer()
  } catch {
    return null
  }
}

/** “A’zo bo‘lish” shaklini qabul qiladi (Ustav, 4.1–4.2-bandlar) va a’zolik guvohnomasini darhol beradi */
export async function submitMembership(fd: FormData): Promise<MemberState> {
  // botlar uchun yashirin maydon
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }

  const lastName = str(fd.get('lastName'))
  const firstName = str(fd.get('firstName'))
  const patronymic = str(fd.get('patronymic'))
  const birthDate = str(fd.get('birthDate'))
  const citizenship = str(fd.get('citizenship')) as Fuqarolik
  const phone = str(fd.get('phone'))
  const email = str(fd.get('email'))
  const place = str(fd.get('place')) === 'boshqa' ? str(fd.get('placeOther')) : str(fd.get('place'))
  const photo = fd.get('photo')
  const bugun = bugunSana()

  const errors: MemberState['errors'] = {}
  if (!ISM.test(lastName)) errors.lastName = 'Familiyangizni lotin yozuvida kiriting.'
  if (!ISM.test(firstName)) errors.firstName = 'Ismingizni lotin yozuvida kiriting.'
  if (patronymic && !ISM.test(patronymic)) errors.patronymic = 'Otangizning ismini lotin yozuvida kiriting.'
  if (!sanaTogri(birthDate)) errors.birthDate = 'Tug‘ilgan sanangizni to‘liq kiriting.'
  else {
    const y = yosh(birthDate, bugun)
    if (y < 14 || y > 30) errors.birthDate = 'Ittifoqqa 14 yoshga to‘lgan va 30 yoshdan oshmagan shaxslar a’zo bo‘lishi mumkin (Ustavning 4.2-bandi).'
  }
  if (!FUQAROLIK.some((f) => f.v === citizenship)) errors.citizenship = 'Fuqaroligingizni tanlang.'
  const digits = phone.replace(/\D/g, '')
  // yagona shakl: +998901234567 (takror tekshiruvi va saqlash uchun)
  const phoneNorm = `+${digits}`
  if (digits.length < 9 || digits.length > 15) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160)
    errors.email = 'Elektron pochta manzilini to‘g‘ri kiriting.'
  if (place.length < 3 || place.length > 200) errors.place = 'O‘qish yoki ish joyingizni ko‘rsating.'
  // bot ulangan bo‘lsa, Telegram tasdig‘i majburiy: guvohnoma darhol berilgani uchun soxta arizalarni cheklaydi
  const tgTasdiq = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken'))).catch(() => null) : null
  if (botYoqilgan() && !tgTasdiq) errors.telegram = 'Telegram hisobingizni tasdiqlang.'
  if (fd.get('agree') !== 'on') errors.agree = 'Ustav bilan tanishganingizni tasdiqlang.'
  if (fd.get('consent') !== 'on') errors.consent = 'Shaxsiy ma’lumotlaringizni qayta ishlashga rozilik bildiring.'

  let surat: Buffer | null = null
  if (fd.get('suratli') === 'ha') {
    if (!(photo instanceof File) || !photo.size) errors.photo = 'Suratingizni yuklang yoki suratsiz guvohnomani tanlang.'
    else if (photo.size > SURAT_MAX) errors.photo = 'Surat hajmi 8 MB dan oshmasin.'
  }
  if (Object.keys(errors).length) return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  // faqat to‘g‘ri to‘ldirilgan ariza hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()), 'membership'))
    return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  if (fd.get('suratli') === 'ha') {
    // navbatdagi har bir surat xotirada turadi — ko‘payib ketsa, keyinroq yuborish so‘raladi
    if (navbatTola(8)) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
    surat = await navbatda(() => suratTayyorla(photo as File))
    if (!surat) {
      const photoErr = 'JPG, PNG yoki WEBP shaklidagi, tomonlari kamida 300 piksel bo‘lgan boshqa surat yuklang.'
      return { ok: false, errors: { photo: photoErr }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    }
  }

  // tasdiq arizadan oldin ishlatib qo‘yiladi: bitta tasdiq bilan ikkita ariza o‘tmaydi
  if (tgTasdiq && !(await tgTasdiq.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  let suratId: number | undefined
  try {
    const payload = await getPayload({ config })
    // takroriy ariza bloklanmaydi (boshqa odam raqamini band qila olmasin) — xodimlar uchun “Takroriy” belgisi qo‘yiladi;
    // foydalanuvchiga javob bir xil (raqam bazada bor-yo‘qligi oshkor qilinmaydi)
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const dup = await payload.count({
      collection: 'memberships',
      where: { and: [{ phone: { equals: phoneNorm } }, { createdAt: { greater_than: since } }] },
      overrideAccess: true,
    })
    const token = yangiToken()
    if (surat) {
      const s = await payload.create({
        collection: 'membership-photos',
        data: {},
        file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length },
        overrideAccess: true,
      })
      suratId = s.id
    }
    const ariza = await payload.create({
      collection: 'memberships',
      data: {
        // oddiy a’zolik avtomatik qabul qilinadi; takroriy ariza xodimga belgilab ko‘rsatiladi
        status: dup.totalDocs > 0 ? 'takror' : 'qabul',
        name: [lastName, firstName, patronymic].filter(Boolean).join(' '),
        lastName,
        firstName,
        patronymic: patronymic || undefined,
        birthDate,
        birthYear: Number(birthDate.slice(0, 4)),
        citizenship,
        phone: phoneNorm,
        email,
        place,
        photo: suratId,
        tgChat: tgTasdiq?.chat.id,
        level: 'azo',
        certNo: await yangiRaqam(payload, Number(bugun.slice(0, 4))),
        certIssuedAt: bugun,
        certValidUntil: amalQilishMuddati(birthDate),
        certToken: token,
        certCode: yangiKod(),
      },
      overrideAccess: true,
    })
    // guvohnoma Telegramga javobdan keyin yuboriladi — odam sahifani kutib qolmaydi
    if (tgTasdiq) {
      after(() => guvohnomaYubor(ariza.id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.'))
    }
    return { ok: true, token, message: 'Arizangiz qabul qilindi.' }
  } catch (err) {
    logError('a’zolik', err)
    await tgTasdiq?.qaytar()
    // ariza saqlanmasa, surat egasiz qolmasin
    if (suratId) {
      const payload = await getPayload({ config })
      await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    }
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
