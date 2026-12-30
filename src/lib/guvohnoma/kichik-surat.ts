import 'server-only'

import sharp, { type ResizeOptions } from 'sharp'

/**
 * Ro‘yxat va kartalardagi kichik suratlar. Guvohnoma chizish navbatidan alohida yuradi: guvohnomalar ko‘p berilayotganda ham
 * suratlar darhol ochiladi. Tayyor surat xotirada turadi (hammasi 16 MB gacha), fayl nomi har bir surat uchun yangi, shuning uchun eskirmaydi.
 */
const XOTIRA = 16 * 1024 * 1024
const BIR_VAQTDA = 2
const KUTUVCHI = 300
const tayyor = new Map<string, Buffer>()
const chizilmoqda = new Map<string, Promise<Buffer>>()
const navbat: (() => void)[] = []
let hajm = 0
let band = 0

export class SuratBand extends Error {}

function saqla(k: string, b: Buffer) {
  tayyor.set(k, b)
  hajm += b.length
  for (const [eski, x] of tayyor) {
    if (hajm <= XOTIRA) break
    tayyor.delete(eski)
    hajm -= x.length
  }
}

async function chiz(fayl: string, o: ResizeOptions, sifat: number): Promise<Buffer> {
  if (band >= BIR_VAQTDA) await new Promise<void>((r) => navbat.push(r))
  else band++
  try {
    return await sharp(fayl).rotate().resize(o).webp({ quality: sifat }).toBuffer()
  } finally {
    const keyingi = navbat.shift()
    if (keyingi) keyingi()
    else band--
  }
}

/** Ruxsat bundan oldin tekshiriladi: bu yerda faqat fayl kichraytiriladi */
export async function kichikSurat(fayl: string, o: ResizeOptions, sifat = 80): Promise<Buffer> {
  const k = `${fayl}|${JSON.stringify(o)}|${sifat}`
  const bor = tayyor.get(k)
  if (bor) {
    // oxirgi so‘ralgani oxirida turadi: xotira to‘lsa, eng eskisi chiqadi
    tayyor.delete(k)
    tayyor.set(k, bor)
    return bor
  }
  const kut = chizilmoqda.get(k)
  if (kut) return kut
  if (navbat.length >= KUTUVCHI) throw new SuratBand('Suratlar navbati to‘lgan')
  const p = chiz(fayl, o, sifat).then((b) => (saqla(k, b), b)).finally(() => chizilmoqda.delete(k))
  chizilmoqda.set(k, p)
  return p
}
