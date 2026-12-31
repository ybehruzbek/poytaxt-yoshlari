'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import config from '@payload-config'
import { APPEAL_FILE_MAX, APPEAL_FILE_TYPES, APPEAL_TYPES } from '@/collections/Appeals'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { telefonNorm } from '@/lib/telefon'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { mavzuYangila } from '@/lib/tgchat/yozish'

export type AppealField = 'type' | 'name' | 'phone' | 'email' | 'message' | 'telegram' | 'file'
export type AppealState = {
  ok: boolean
  message?: string
  errors?: Partial<Record<AppealField, string>>
}

const ALLOWED_EXT = /\.(pdf|jpe?g|png|webp|docx?)$/i

const str = (fd: FormData, k: string) => String(fd.get(k) ?? '').trim()

/** Saytdagi "Ariza, taklif yoki şikoyat" şaklini qabul qiladi */
export async function submitAppeal(fd: FormData): Promise<AppealState> {
  // bot uchun yashirin maydon to'ldirilgan bo'lsa — jimgina "qabul qilindi" deymiz
  if (str(fd, 'website')) return { ok: true, message: 'Murojaatingiz qabul qilindi. Javob ko‘rsatilgan telefon yoki elektron pochta orqali beriladi.' }

  const type = str(fd, 'type')
  const name = str(fd, 'name')
  const phone = str(fd, 'phone')
  const email = str(fd, 'email')
  const message = str(fd, 'message')
  const file = fd.get('file')

  const errors: AppealState['errors'] = {}
  if (!APPEAL_TYPES.some((t) => t.value === type)) errors.type = 'Murojaat turini tanlang.'
  if (name.length < 3 || name.length > 120) errors.name = 'Familiya, ism va otasining ismini to‘liq kiriting.'
  // raqam tasdiqlangan Telegramdan olinadi; bot ulanmagan bo‘lsa, shaklda yoziladi
  const tgTasdiq = botYoqilgan() ? await tasdiqlangan(str(fd, 'tgToken'), true).catch(() => null) : null
  const phoneNorm = tgTasdiq?.chat.phone || telefonNorm(phone) || ''
  if (!phoneNorm && !botYoqilgan()) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) errors.email = 'Elektron pochta manzilini to‘g‘ri kiriting.'
  if (message.length < 10 || message.length > 4000) errors.message = 'Xabar kamida 10 ta belgidan iborat bo‘lsin.'

  // bot ulangan bo‘lsa, murojaat faqat tasdiqlangan Telegram hisobi bilan qabul qilinadi (raqam va username shu suhbatda)
  if (botYoqilgan() && !tgTasdiq) errors.telegram = fd.get('tgToken') ? 'Tasdiq muddati tugagan yoki ariza allaqachon yuborilgan. Botni tekshiring: javob kelgan bo‘lishi mumkin. Kelmagan bo‘lsa, hisobingizni qaytadan tasdiqlang.' : 'Telegram hisobingiz tasdiqlanmagan. Botni oching va undan kelgan 6 xonali kodni kiriting.'

  let upload: File | null = null
  if (file instanceof File && file.size > 0) {
    if (file.size > APPEAL_FILE_MAX) errors.file = 'Fayl hajmi 10 MB dan oshmasin.'
    else if (!APPEAL_FILE_TYPES.includes(file.type) || !ALLOWED_EXT.test(file.name))
      errors.file = 'Faqat PDF, JPG, PNG, WEBP yoki Word (DOC, DOCX) fayl biriktiring.'
    else upload = file
  }

  if (Object.keys(errors).length) return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  // faqat to‘g‘ri to‘ldirilgan murojaat hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()))) return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  const obuna = tgTasdiq ? await obunaXatosi(tgTasdiq.chat, 'murojaat') : null
  if (obuna) return { ok: false, errors: { telegram: obuna }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  // tasdiq oldindan ishlatib qo‘yiladi: bitta tasdiq bilan ikkita murojaat o‘tmaydi
  if (tgTasdiq && !(await tgTasdiq.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  let fileId: number | undefined
  try {
    const payload = await getPayload({ config })
    if (upload) {
      const data = Buffer.from(await upload.arrayBuffer())
      const doc = await payload.create({
        collection: 'appeal-files',
        data: {},
        file: { data, mimetype: upload.type, name: upload.name.slice(-120), size: upload.size },
        overrideAccess: true,
      })
      fileId = doc.id as number
    }
    const murojaat = await payload.create({
      collection: 'appeals',
      data: {
        type: type as (typeof APPEAL_TYPES)[number]['value'],
        status: 'yangi',
        name,
        phone: phoneNorm,
        email,
        message,
        ...(fileId ? { file: fileId } : {}),
        tgChat: tgTasdiq?.chat.id,
      },
      overrideAccess: true,
    })
    if (tgTasdiq) {
      // panelda shu odamning suhbati murojaat mavzusi bilan turadi; shikoyat va taklif turidan bilinadi
      if (type === 'ariza') await mavzuYangila(tgTasdiq.chat.id, message).catch((e) => logError('mavzu', e))
      after(() => xabarBer(tgTasdiq.chat.id, `Murojaatingiz qabul qilindi. Raqami: ${murojaat.id}. Javob shu yerga yuboriladi, qo‘shimcha savolingizni ham shu yerga yozishingiz mumkin.`))
      return { ok: true, message: 'Murojaatingiz qabul qilindi. Javob Telegram orqali beriladi.' }
    }
    return { ok: true, message: 'Murojaatingiz qabul qilindi. Javob ko‘rsatilgan telefon yoki elektron pochta orqali beriladi.' }
  } catch (err) {
    logError('murojaat', err)
    await tgTasdiq?.qaytar()
    // murojaat saqlanmasa, biriktirilgan maxfiy fayl egasiz qolmasin
    if (fileId) {
      const payload = await getPayload({ config })
      await payload.delete({ collection: 'appeal-files', id: fileId, overrideAccess: true }).catch(() => {})
    }
    if (upload && !fileId && (err as Error)?.name === 'ValidationError') return { ok: false, errors: { file: 'Fayl shikastlangan yoki turi mos emas. Boshqa fayl biriktiring.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    return { ok: false, message: 'Murojaatni saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
