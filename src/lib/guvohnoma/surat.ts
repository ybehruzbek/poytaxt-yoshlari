import 'server-only'

import sharp from 'sharp'

import { toJoriyAlifbo } from '@/lib/alifbo'

import { hujjatKadri, KADR_BOYI, suratOlchovi, suratXatosi, TALAB_BOYI, TALAB_ENI } from './surat-talab'

export const SURAT_MAX = 8 * 1024 * 1024
/** Ism faqat lotin yozuvida (guvohnoma lotin alifbosida): harflar, tutuq belgisi, defis va bo‘sh joy */
export const ISM = /^(?=.*[A-Za-z\u00C0-\u024F])[A-Za-z\u00C0-\u024F'`´‘’ʻʼ -]{2,50}$/

/** Ismdagi o‘ g‘ va tutuq belgilari bitta shaklga keladi. Haddan uzun matn o‘zgarishsiz qoladi: uni ISM rad etadi, imlo qoidalari ustida vaqt ketmaydi */
export const ismJoriy = (s: string) => (s.length > 50 ? s : toJoriyAlifbo(s))

const SHAKL = { xato: 'JPG, PNG yoki WEBP shaklidagi, tomonlari kamida 300 piksel bo‘lgan boshqa surat yuklang.' }

/** Surat 3×4 nisbatga qirqiladi, burilishi to‘g‘rilanadi, EXIF (joylashuv, qurilma) tashlab yuboriladi va hujjat talabiga mosligi tekshiriladi */
export async function suratTayyorla(f: File): Promise<{ surat: Buffer } | { xato: string }> {
  try {
    const im = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 50_000_000 })
    const m = await im.metadata()
    if (!['jpeg', 'png', 'webp'].includes(m.format ?? '') || Math.min(m.width ?? 0, m.height ?? 0) < 300) return SHAKL
    // juda cho‘zilgan rasm 3×4 suratga yaramaydi va ochilganda kichraymaydi (xotira)
    if (Math.max(m.width ?? 0, m.height ?? 0) > 3 * Math.min(m.width ?? 0, m.height ?? 0)) return SHAKL
    // oddiy JPEG kichraytirib ochiladi (telefon kamerasi — 50 MP gacha); progressiv yoki 4 kanalli JPEG, PNG va WEBP
    // xotiraga to‘liq yoyiladi — 16 MP gacha
    if ((m.format !== 'jpeg' || m.isProgressive || (m.channels ?? 3) > 3) && (m.width ?? 0) * (m.height ?? 0) > 16_000_000) return SHAKL
    const { data, info } = await im.rotate().resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true }).flatten({ background: '#fff' }).toColourspace('srgb').raw().toBuffer({ resolveWithObject: true })
    const { width: w, height: h } = info
    const asl = () => sharp(data, { raw: { width: w, height: h, channels: info.channels as 3 } })
    // yuz hamma guvohnomada bir xil yiriklikda chiqsin: bosh topilsa, surat unga yaqinlashtirib qirqiladi
    const n = await asl().resize({ height: KADR_BOYI }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
    const k = hujjatKadri(n.data, n.info.width, n.info.height, 3)
    const kadr = k && k.h * h >= 300 ? asl().extract({ left: Math.floor(k.x * w), top: Math.floor(k.y * h), width: Math.floor(k.w * w), height: Math.floor(k.h * h) }) : asl()
    const surat = await kadr.resize(720, 960, { fit: 'cover' }).jpeg({ quality: 93 }).toBuffer()
    const kichik = await sharp(surat).resize(TALAB_ENI, TALAB_BOYI).removeAlpha().toColourspace('srgb').raw().toBuffer()
    const xato = suratXatosi(suratOlchovi(kichik, 3))
    return xato ? { xato } : { surat }
  } catch {
    return SHAKL
  }
}
