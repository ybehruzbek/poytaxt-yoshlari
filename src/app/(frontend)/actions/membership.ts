'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { FUQAROLIK, type Fuqarolik } from '@/lib/guvohnoma/daraja'
import { bugunSana, sanaTogri, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { ISM, ismJoriy, SURAT_MAX, suratTayyorla } from '@/lib/guvohnoma/surat'
import { birmaBir, takrorTop, yangiGuvohnoma, yangila } from '@/lib/guvohnoma/takror'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { joyOqi } from '@/lib/joy'
import { isJins } from '@/lib/shaxs'
import { telefonNorm } from '@/lib/telefon'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaHolati } from '@/lib/tgchat/obuna'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

export type MemberField = 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'gender' | 'citizenship' | 'phone' | 'email' | 'place' | 'telegram' | 'photo' | 'agree' | 'consent'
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
  const lastName = ismJoriy(str(fd.get('lastName')))
  const firstName = ismJoriy(str(fd.get('firstName')))
  const patronymic = ismJoriy(str(fd.get('patronymic')))
  const birthDate = str(fd.get('birthDate'))
  const citizenship = str(fd.get('citizenship')) as Fuqarolik
  const phone = str(fd.get('phone'))
  const email = str(fd.get('email'))
  const gender = str(fd.get('gender'))
  const photo = fd.get('photo')
  const bugun = bugunSana()

  const errors: MemberState['errors'] = {}
  if (!ISM.test(lastName)) errors.lastName = 'Familiyangizni lotin yozuvida kiriting.'
  if (!ISM.test(firstName)) errors.firstName = 'Ismingizni lotin yozuvida kiriting.'
  if (!ISM.test(patronymic)) errors.patronymic = 'Otangizning ismini lotin yozuvida kiriting.'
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
  const joy = await joyOqi(fd)
  if ('xato' in joy) errors.place = joy.xato
  if (!isJins(gender)) errors.gender = 'Jinsingizni tanlang.'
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
  if (Object.keys(errors).length || 'xato' in joy || !isJins(gender)) return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  // faqat to‘g‘ri to‘ldirilgan ariza hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()), 'membership'))
    return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  // Telegramga so‘rov faqat to‘g‘ri to‘ldirilgan arizada ketadi
  if (tgTasdiq) {
    const o = await obunaHolati(tgTasdiq.chat)
    if (o.shart && !o.obuna) return { ok: false, errors: { telegram: `Guvohnoma olish uchun ${o.nom} Telegram kanaliga obuna bo‘ling.` }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  }
  if (fd.get('suratli') === 'ha') {
    // navbatdagi har bir surat xotirada turadi — ko‘payib ketsa, keyinroq yuborish so‘raladi
    if (navbatTola(8)) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
    const r = await navbatda(() => suratTayyorla(photo as File))
    if ('xato' in r) return { ok: false, errors: { photo: r.xato }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    surat = r.surat
  }

  // tasdiq arizadan oldin ishlatib qo‘yiladi: bitta tasdiq bilan ikkita ariza o‘tmaydi
  if (tgTasdiq && !(await tgTasdiq.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  let suratId: number | undefined
  try {
    const payload = await getPayload({ config })
    if (surat) {
      const s = await payload.create({
        collection: 'membership-photos',
        data: {},
        file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length },
        overrideAccess: true,
      })
      suratId = s.id
    }
    const malumot = {
      name: [lastName, firstName, patronymic].filter(Boolean).join(' '),
      lastName,
      firstName,
      patronymic: patronymic || undefined,
      birthDate,
      birthYear: Number(birthDate.slice(0, 4)),
      citizenship,
      phone: phoneNorm,
      email,
      ...joy,
      gender,
      photo: suratId,
      tgChat: tgTasdiq?.chat.id,
    }
    return await birmaBir(async (): Promise<MemberState> => {
      const takror = await takrorTop(payload, { lastName, firstName, birthDate }, tgTasdiq?.chat.id)
      if (takror?.tur === 'yangilash') {
        const { id, certToken } = takror.m
        await yangila(payload, takror.m, malumot)
        after(() => guvohnomaYubor(id, 'Ma’lumotlaringiz yangilandi. Guvohnoma raqamingiz o‘zgarmadi.'))
        return { ok: true, token: certToken ?? undefined, message: 'Sizda guvohnoma bor edi: u yangi ma’lumotlaringiz bilan yangilandi.' }
      }
      if (takror) {
        // kimning guvohnomasi borligi arizachiga aytilmaydi: ism va sanani boshqa odam ham bilishi mumkin
        await payload.create({ collection: 'memberships', data: { ...malumot, status: 'tekshir', dupOf: takror.m.id }, overrideAccess: true })
        const suhbat = tgTasdiq?.chat.id
        if (suhbat) after(() => xabarBer(suhbat, 'A’zolik arizangiz Kengashga yuborildi. Ma’lumotlaringiz tekshirilgach, natija shu yerga keladi.'))
        return { ok: true, message: 'Ma’lumotlaringiz qo‘shimcha tekshiriladi. Natija Telegramingizga keladi.' }
      }
      // shu telefon bilan boshqa odam ham guvohnoma olgan bo‘lsa, xodimlar uchun “Takroriy” belgisi qo‘yiladi
      const dup = await payload.count({ collection: 'memberships', where: { and: [{ phone: { equals: phoneNorm } }, { certNo: { exists: true } }, { or: [{ certRevokedAt: { exists: false } }, { certReissue: { equals: false } }, { certReissue: { exists: false } }] }] }, overrideAccess: true })
      const g = await yangiGuvohnoma(payload, birthDate)
      const ariza = await payload.create({ collection: 'memberships', data: { ...malumot, ...g, status: dup.totalDocs > 0 ? 'takror' : 'qabul' }, overrideAccess: true })
      // guvohnoma Telegramga javobdan keyin yuboriladi — odam sahifani kutib qolmaydi
      if (tgTasdiq) after(() => guvohnomaYubor(ariza.id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', true))
      return { ok: true, token: g.certToken, message: 'Arizangiz qabul qilindi.' }
    })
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
