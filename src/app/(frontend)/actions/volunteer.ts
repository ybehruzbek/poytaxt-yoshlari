'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { getVolDirs } from '@/lib/cms/imkoniyatlar'
import { getVolSahifa } from '@/lib/cms/sahifalar'
import { joyOqi } from '@/lib/joy'
import { telefonNorm } from '@/lib/telefon'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { yangiToken } from '@/lib/guvohnoma/raqam'
import { suratIzi } from '@/lib/guvohnoma/surat-izi'
import { cheklovXatosi } from '@/lib/guvohnoma/surat-cheklov'
import { SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { suratOchir, suratSaqla, volShaxs } from '@/lib/guvohnoma/volontyor-ariza'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

export type VolField = 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'gender' | 'phone' | 'photo' | 'place' | 'dirs' | 'agree' | 'telegram'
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
  const shaxs = volShaxs(fd)
  const { yosh: age } = shaxs
  const phone = str(fd.get('phone'))
  const photo = fd.get('photo')
  const about = str(fd.get('about')).slice(0, 1000)
  const { TIMES } = await getVolSahifa()
  const time = TIMES.includes(str(fd.get('time'))) ? str(fd.get('time')) : ''
  const ids = fd.getAll('dirs').map(String)
  // yönalişlar admin paneldagi röyxatdan tekşiriladi
  const dirs = (await getVolDirs()).filter((d) => ids.includes(d.id))

  const errors: VolState['errors'] = { ...shaxs.errors }
  // raqam Telegramdan olinadi; bot ulanmagan bo‘lsa, shaklda yoziladi
  const tg = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken')), true).catch(() => null) : null
  if (botYoqilgan() && !tg) errors.telegram = fd.get('tgToken') ? 'Tasdiq muddati tugagan yoki ariza allaqachon yuborilgan. Botni tekshiring: javob kelgan bo‘lishi mumkin. Kelmagan bo‘lsa, hisobingizni qaytadan tasdiqlang.' : 'Telegram hisobingiz tasdiqlanmagan. Botni oching va undan kelgan 6 xonali kodni kiriting.'
  const phoneNorm = tg?.chat.phone || telefonNorm(phone) || ''
  if (!phoneNorm && !botYoqilgan()) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!(photo instanceof File) || !photo.size) errors.photo = 'Suratingizni yuklang.'
  else if (photo.size > SURAT_MAX) errors.photo = 'Surat hajmi 8 MB dan oshmasin.'
  else {
    const belgi = suratTasdiqXatosi(fd)
    if (belgi) errors.photo = belgi
  }
  const joy = await joyOqi(fd)
  if ('xato' in joy) errors.place = joy.xato
  if (!dirs.length) errors.dirs = 'Kamida bitta yo‘nalishni tanlang.'
  else if (age > 0 && age < 18 && dirs.some((d) => d.age === 18))
    errors.dirs =
      'Favqulodda vaziyatlar yo‘nalishida faqat 18 yoshdan katta volontyorlar ishtirok etadi (Qonunning 12-moddasi).'
  if (fd.get('agree') !== 'on')
    errors.agree = 'Shaxsiy ma’lumotlarni qayta ishlashga roziligingizni tasdiqlang.'

  if (Object.keys(errors).length || 'xato' in joy)
    return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  // faqat to‘g‘ri to‘ldirilgan ariza hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()), 'volunteer'))
    return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  // bitta Telegram hisobi — bitta volontyor
  if (tg) {
    const x = await obunaXatosi(tg.chat, 'ariza')
    if (x) return { ok: false, errors: { telegram: x }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    const p = await getPayload({ config })
    const oldingi = (await p.find({ collection: 'volunteers', where: { and: [{ tgChat: { equals: tg.chat.id } }, { status: { not_equals: 'rad' } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
    if (oldingi.some((v) => v.certNo && guvohnomaHolati(v, bugunSana()) === 'muddati')) return { ok: false, errors: { telegram: 'Volontyor guvohnomangizning muddati tugagan. Yangi ariza shart emas: botga yozing, Kengash uni bir yilga uzaytiradi, soatlaringiz saqlanadi.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    // guvohnomasi bekor qilingan odam qayta ariza bera oladi
    if (oldingi.some((v) => !v.certNo || guvohnomaHolati(v, bugunSana()) === 'haqiqiy')) return { ok: false, errors: { telegram: 'Bu Telegram hisobi bilan volontyorlikka ariza berilgan. Natija shu hisobga keladi, savolingiz bo‘lsa, botga yozing.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  }
  if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const surat = await navbatda(() => suratTayyorla(photo as File), 'surat')
  if ('xato' in surat) return { ok: false, errors: { photo: surat.xato }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  const iz = await suratIzi(surat.surat, Buffer.from(await (photo as File).arrayBuffer()))
  const chek = tg && (await cheklovXatosi(tg.chat.id, iz))
  if (chek) return { ok: false, errors: { photo: chek }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  if (tg && !(await tg.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  let suratId: number | undefined
  try {
    const payload = await getPayload({ config })
    suratId = await suratSaqla(payload, surat.surat, iz)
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
        ...shaxs.data,
        phone: phoneNorm,
        photo: suratId,
        certToken: yangiToken(),
        ...joy.joy,
        direction: dirs[0].t,
        dirs: dirs.map((d) => d.t).join('; '),
        time: time || undefined,
        about: about || undefined,
        tgChat: tg?.chat.id,
      },
      overrideAccess: true,
    })
    const no = `VA-${bugunSana().slice(0, 4)}-${String(doc.id).padStart(5, '0')}`
    if (tg) after(() => xabarBer(tg.chat.id, `Volontyorlikka arizangiz Kengashga yuborildi. Ariza raqami: ${no}. Kengash mutaxassisi telefon orqali Siz bilan bog‘lanadi. Arizangiz tasdiqlansa, volontyorlarning yopiq guruhiga qo‘shilish havolasi shu yerga keladi.`))
    return { ok: true, no, message: 'Arizangiz qabul qilindi.' }
  } catch (err) {
    logError('volontyorlik', err)
    await tg?.qaytar()
    await suratOchir(suratId)
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
