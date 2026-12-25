'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { FUQAROLIK, type Fuqarolik } from '@/lib/guvohnoma/daraja'
import { amalQilishMuddati, bugunSana, sanaTogri, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { yangiKod, yangiRaqam, yangiToken } from '@/lib/guvohnoma/raqam'
import { ISM, SURAT_MAX, suratTayyorla } from '@/lib/guvohnoma/surat'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { telefonNorm } from '@/lib/telefon'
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

/** “A’zo bo‘lish” shaklini qabul qiladi (Ustav, 4.1–4.2-bandlar) va a’zolik guvohnomasini darhol beradi */
export async function submitMembership(fd: FormData): Promise<MemberState> {
  // botlar uchun yashirin maydon
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }

  // o‘ g‘ va tutuq belgisi har xil yozilgan bo‘lsa ham, bitta shaklda saqlanadi
  const lastName = toJoriyAlifbo(str(fd.get('lastName')))
  const firstName = toJoriyAlifbo(str(fd.get('firstName')))
  const patronymic = toJoriyAlifbo(str(fd.get('patronymic')))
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
    const x = yoshXatosi(birthDate, bugun)
    if (x) errors.birthDate = x
  }
  if (!FUQAROLIK.some((f) => f.v === citizenship)) errors.citizenship = 'Fuqaroligingizni tanlang.'
  // yagona shakl: +998901234567 (takror tekshiruvi va saqlash uchun)
  const phoneNorm = telefonNorm(phone) ?? ''
  if (!phoneNorm) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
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
