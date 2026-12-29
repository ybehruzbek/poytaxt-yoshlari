import 'server-only'

import sharp from 'sharp'

const SHAKL = { xato: 'JPG, PNG yoki WEBP shaklidagi, tomonlari kamida 300 piksel bo‘lgan boshqa surat tanlang.' }

/**
 * Yoshlar kengashi sahifasidagi ijodiy surat: hujjat talabi (oq fon, yuz holati) qo‘yilmaydi. 3×4 kadrni yetakchi brauzerda o‘zi tanlaydi,
 * bu yerda faqat o‘lcham va shakl tekshiriladi, EXIF (joylashuv, qurilma) tashlab yuboriladi.
 */
export async function sahifaSuratiTayyorla(f: File): Promise<{ surat: Buffer } | { xato: string }> {
  try {
    const im = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 20_000_000 })
    const m = await im.metadata()
    const [w, h] = [m.width ?? 0, m.height ?? 0]
    if (!['jpeg', 'png', 'webp'].includes(m.format ?? '') || (m.pages ?? 1) > 1 || Math.min(w, h) < 300 || Math.max(w, h) > 3 * Math.min(w, h)) return SHAKL
    return { surat: await im.rotate().resize(900, 1200, { fit: 'cover' }).flatten({ background: '#fff' }).toColourspace('srgb').jpeg({ quality: 88, mozjpeg: true }).toBuffer() }
  } catch {
    return SHAKL
  }
}
