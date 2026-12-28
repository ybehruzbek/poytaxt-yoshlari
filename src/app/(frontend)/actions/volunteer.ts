'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { getVolDirs } from '@/lib/cms/imkoniyatlar'
import { getVolSahifa } from '@/lib/cms/sahifalar'
import { joyOqi } from '@/lib/joy'
import { isJins } from '@/lib/shaxs'
import { telefonNorm } from '@/lib/telefon'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

export type VolField = 'name' | 'gender' | 'birthYear' | 'phone' | 'place' | 'dirs' | 'telegram' | 'agree'
export type VolState = {
  ok: boolean
  message: string
  errors?: Partial<Record<VolField, string>>
  /** ariza röyxat raqami */
  no?: string
}

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '')

/** “Volontyorlik” sahifasidagi arizani qabul qiladi (Qonun ÖRQ–585, 12-modda: 16 yoşdan) */
export async function submitVolunteer(fd: FormData): Promise<VolState> {
  // botlar uçun yaşirin maydon
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }
  const ism = str(fd.get('name'))
  const name = ism.length > 120 ? ism : toJoriyAlifbo(ism)
  const phone = str(fd.get('phone'))
  const gender = str(fd.get('gender'))
  const about = str(fd.get('about')).slice(0, 1000)
  const { TIMES } = await getVolSahifa()
  const time = TIMES.includes(str(fd.get('time'))) ? str(fd.get('time')) : ''
  const ids = fd.getAll('dirs').map(String)
  // yönalişlar admin paneldagi röyxatdan tekşiriladi
  const dirs = (await getVolDirs()).filter((d) => ids.includes(d.id))
  const yearRaw = str(fd.get('birthYear'))
  const birthYear = /^\d{4}$/.test(yearRaw) ? Number(yearRaw) : 0
  const age = new Date().getFullYear() - birthYear

  const errors: VolState['errors'] = {}
  if (name.length < 5 || name.length > 120)
    errors.name = 'Familiya, ism va otasining ismini to‘liq kiriting.'
  if (!birthYear || age < 16 || age > 35)
    errors.birthYear =
      'Volontyorlik faoliyatini 16 yoshga to‘lgan shaxslar amalga oshirishi mumkin (Qonunning 12-moddasi).'
  const phoneNorm = telefonNorm(phone) ?? ''
  if (!phoneNorm)
    errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  const joy = await joyOqi(fd)
  if ('xato' in joy) errors.place = joy.xato
  if (!isJins(gender)) errors.gender = 'Jinsingizni tanlang.'
  if (!dirs.length) errors.dirs = 'Kamida bitta yo‘nalishni tanlang.'
  else if (age < 18 && dirs.some((d) => d.age === 18))
    errors.dirs =
      'Favqulodda vaziyatlar yo‘nalishida faqat 18 yoshdan katta volontyorlar ishtirok etadi (Qonunning 12-moddasi).'
  if (fd.get('agree') !== 'on')
    errors.agree = 'Shaxsiy ma’lumotlarni qayta ishlashga roziligingizni tasdiqlang.'

  // bot ulangan bo‘lsa, Telegram tasdig‘i majburiy: natija va guruh havolasi shu hisobga boradi
  const tg = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken'))).catch(() => null) : null
  if (botYoqilgan() && !tg) errors.telegram = 'Telegram hisobingizni tasdiqlang.'

  if (Object.keys(errors).length || 'xato' in joy || !isJins(gender))
    return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  // faqat to‘g‘ri to‘ldirilgan ariza hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()), 'volunteer'))
    return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  if (tg && !(await tg.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  try {
    const payload = await getPayload({ config })
    const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
    const dup = await payload.count({
      collection: 'volunteers',
      where: { and: [{ phone: { equals: phoneNorm } }, { createdAt: { greater_than: since } }] },
      overrideAccess: true,
    })
    const doc = await payload.create({
      collection: 'volunteers',
      data: {
        status: dup.totalDocs > 0 ? 'takror' : 'yangi',
        name,
        birthYear,
        phone: phoneNorm,
        ...joy.joy,
        gender,
        dirs: dirs.map((d) => d.t).join('; '),
        time: time || undefined,
        about: about || undefined,
        tgChat: tg?.chat.id,
      },
      overrideAccess: true,
    })
    const no = `V-${new Date().getFullYear()}-${String(doc.id).padStart(5, '0')}`
    if (tg) after(() => xabarBer(tg.chat.id, `Volontyorlikka arizangiz Kengashga yuborildi. Ariza raqami: ${no}. Kengash mutaxassisi telefon orqali Siz bilan bog‘lanadi. Arizangiz tasdiqlansa, volontyorlarning yopiq guruhiga qo‘shilish havolasi shu yerga keladi.`))
    return { ok: true, no, message: 'Arizangiz qabul qilindi.' }
  } catch (err) {
    logError('volontyorlik', err)
    await tg?.qaytar()
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
