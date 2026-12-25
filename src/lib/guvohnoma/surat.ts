import 'server-only'

import sharp from 'sharp'

import { toJoriyAlifbo } from '@/lib/alifbo'

export const SURAT_MAX = 8 * 1024 * 1024
/** Ism faqat lotin yozuvida (guvohnoma lotin alifbosida): harflar, tutuq belgisi, defis va bo‘sh joy */
export const ISM = /^(?=.*[A-Za-z\u00C0-\u024F])[A-Za-z\u00C0-\u024F'`´‘’ʻʼ -]{2,50}$/

/** Ismdagi o‘ g‘ va tutuq belgilari bitta shaklga keladi. Haddan uzun matn o‘zgarishsiz qoladi: uni ISM rad etadi, imlo qoidalari ustida vaqt ketmaydi */
export const ismJoriy = (s: string) => (s.length > 50 ? s : toJoriyAlifbo(s))

/** Surat 3×4 nisbatga qirqiladi, burilishi to‘g‘rilanadi, EXIF (joylashuv, qurilma) tashlab yuboriladi */
export async function suratTayyorla(f: File): Promise<Buffer | null> {
  try {
    const im = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 50_000_000 })
    const m = await im.metadata()
    if (!['jpeg', 'png', 'webp'].includes(m.format ?? '') || Math.min(m.width ?? 0, m.height ?? 0) < 300) return null
    // juda cho‘zilgan rasm 3×4 suratga yaramaydi va ochilganda kichraymaydi (xotira)
    if (Math.max(m.width ?? 0, m.height ?? 0) > 3 * Math.min(m.width ?? 0, m.height ?? 0)) return null
    // oddiy JPEG kichraytirib ochiladi (telefon kamerasi — 50 MP gacha); progressiv yoki 4 kanalli JPEG, PNG va WEBP
    // xotiraga to‘liq yoyiladi — 16 MP gacha
    if ((m.format !== 'jpeg' || m.isProgressive || (m.channels ?? 3) > 3) && (m.width ?? 0) * (m.height ?? 0) > 16_000_000) return null
    return await im.rotate().resize(720, 960, { fit: 'cover' }).flatten({ background: '#fff' }).jpeg({ quality: 93 }).toBuffer()
  } catch {
    return null
  }
}
