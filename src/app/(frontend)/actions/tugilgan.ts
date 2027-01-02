'use server'

import { revalidatePath } from 'next/cache'

import { bugunSana, sanaTogri, yosh } from '@/lib/guvohnoma/muddat'
import { azolikBer, tugYoz } from '@/lib/guvohnoma/rahbar-azolik'
import { tugHolati } from '@/lib/kabinet/tugilgan'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { BLOK_RAD } from '@/lib/tgchat/blok-matn'
import { tugJoyOqi } from '@/lib/tug-joy'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ').slice(0, 100) : '')

/** Kabinetdagi “Tug‘ilgan sana va joy”. Yetakchi va koordinatorga shu yerning o‘zida a’zolik guvohnomasi ham beriladi */
export async function tugilganSaqla(fd: FormData): Promise<R> {
  try {
    const c = await kabinetChat()
    if (!c) return xato('Kabinetga qayta kiring.')
    if (rateLimited(String(c.id), 'yutuq')) return xato('Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    const h = await tugHolati(c.id)
    if (!h) return xato('Avval a’zolik arizasini to‘ldiring.')
    const birthDate = h.sanaKerak ? str(fd.get('birthDate')) : ''
    if (h.sanaKerak) {
      const y = sanaTogri(birthDate) ? yosh(birthDate, bugunSana()) : -1
      if (y < 0) return xato('Tug‘ilgan sanangizni to‘liq kiriting.')
      if (y < 14 || y > 80) return xato('Tug‘ilgan yilingizni tekshiring.')
    }
    const joy = tugJoyOqi(str(fd.get('birthRegion')), str(fd.get('birthDistrict')))
    if ('xato' in joy) return xato(joy.xato)
    if (h.azolikKerak && fd.get('agree') !== 'on') return xato('Ustav bilan tanishganingizni va a’zolikka roziligingizni belgilang.')
    await tugYoz(c.id, h.kim, { ...joy, ...(birthDate ? { birthDate } : {}) })
    const n = h.azolikKerak && h.rahbar ? await azolikBer(h.rahbar, true) : null
    revalidatePath('/[locale]/kabinet', 'layout')
    return {
      ok: true,
      message:
        n === 'berildi' ? 'Saqlandi. A’zolik guvohnomangiz tayyorlanmoqda va Telegramingizga keladi.'
        : n === 'tekshir' ? 'Saqlandi. A’zolik arizangizni Kengash tekshiradi, natijasi Telegramingizga keladi.'
        : n === 'yosh' ? 'Saqlandi. A’zolik guvohnomasi yetakchi yoki koordinator guvohnomangiz bilan birga beriladi.'
        : n === 'band' ? 'Saqlandi. Bu Telegram hisobi bilan boshqa shaxsga a’zolik guvohnomasi berilgan: botga yozing, Kengash hal qiladi.'
        : n === 'blok' ? `Saqlandi. ${BLOK_RAD}`
        : 'Saqlandi.',
    }
  } catch (e) {
    logError('tugilgan-saqlash', e)
    return xato('Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.')
  }
}
