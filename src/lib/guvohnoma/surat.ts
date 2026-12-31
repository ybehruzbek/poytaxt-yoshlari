import 'server-only'

import sharp from 'sharp'

import { toJoriyAlifbo } from '@/lib/alifbo'

import { fonRangi, joylashtir, KADR_BOYI, oqlash, suratOlchovi, suratXatosi, TALAB_BOYI, TALAB_ENI } from './surat-talab'

export const SURAT_MAX = 8 * 1024 * 1024
/** Ism faqat lotin yozuvida (guvohnoma lotin alifbosida): harflar, tutuq belgisi, defis va bo‘sh joy */
export const ISM = /^(?=.*[A-Za-z\u00C0-\u024F])[A-Za-z\u00C0-\u024F'`´‘’ʻʼ -]{2,50}$/

/** Ismdagi o‘ g‘ va tutuq belgilari bitta shaklga keladi. Haddan uzun matn o‘zgarishsiz qoladi: uni ISM rad etadi, imlo qoidalari ustida vaqt ketmaydi */
export const ismJoriy = (s: string) => (s.length > 50 ? s : toJoriyAlifbo(s))

/** Tizim aniqlay olmaydigan talablar (bosh holati, kiyim) uchun shakldagi belgi */
export const suratTasdiqXatosi = (fd: FormData) => (fd.get('suratTasdiq') === 'on' ? null : 'Suratni ko‘rib chiqib, talabga mosligini belgilang.')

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
    const k = joylashtir(n.data, n.info.width, n.info.height, 3, h)
    const left = Math.floor(k.x * w)
    const top = Math.floor(k.y * h)
    const kesilgan = await asl().extract({ left, top, width: Math.min(w - left, Math.max(1, Math.floor(k.w * w))), height: Math.min(h - top, Math.max(1, Math.floor(k.h * h))) }).resize(720, 960, { fit: 'cover' }).removeAlpha().png().toBuffer()
    const olcha = async (b: Buffer) => sharp(b).resize(TALAB_ENI, TALAB_BOYI).removeAlpha().toColourspace('srgb').raw().toBuffer()
    // xira yoki tusli, lekin bir xil fon o‘zi oqartiriladi: odam suratni qaytadan oldirmaydi
    const kichik = await olcha(kesilgan)
    const oq = oqlash(suratOlchovi(kichik, 3), fonRangi(kichik, TALAB_ENI, TALAB_BOYI, 3))
    const surat = await (oq ? sharp(kesilgan).linear(oq, [0, 0, 0]) : sharp(kesilgan)).jpeg({ quality: 93 }).toBuffer()
    const xato = suratXatosi(suratOlchovi(oq ? await olcha(surat) : kichik, 3))
    return xato ? { xato } : { surat }
  } catch {
    return SHAKL
  }
}
