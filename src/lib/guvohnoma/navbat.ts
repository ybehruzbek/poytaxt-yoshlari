import 'server-only'

import sharp from 'sharp'

import { izIsh } from '@/lib/iz'

/**
 * Rasm ishlash xotira va protsessor talab qiladi, serverda esa butun sayt uchun bitta jarayon bor. Shuning uchun navbat uch yo‘lli:
 *   surat — odam ekranda kutib turibdi: arizadagi surati ishlanadi;
 *   karta — guvohnomaning o‘zi: yangi a’zo uni bir necha soniyada olishi kerak;
 *   fon   — PDF va stori: og‘ir va shoshilinch emas, faqat bo‘sh joy qolganda chiziladi, bir vaqtda bittadan.
 * sharp ortiqcha oqim ochmaydi va natijalarni xotirada saqlamaydi.
 */
sharp.cache(false)
sharp.concurrency(1)

export type Yol = 'surat' | 'karta' | 'fon'
const BIR_VAQTDA = 2
/** Navbat uzoq to‘lib tursa ham PDF’lar butunlay qolib ketmaydi: shuncha shoshilinch ishdan keyin bittasi chiziladi */
const FON_ULUSHI = 12
const kut: Record<Yol, (() => void)[]> = { surat: [], karta: [], fon: [] }
let band = 0
let fonda = 0
let ketma = 0

/** Rasm chizish navbati to‘lganmi (sahifadan so‘ralgan fayllar uchun) */
export const navbatTola = (chegara = 100) => kut.karta.length >= chegara
/** Suratini kutayotgan arizachilar ko‘pmi: har bir surat (8 MB gacha) xotirada turadi */
export const suratNavbatiTola = () => kut.surat.length >= 12
export const navbatHolati = () => ({ surat: kut.surat.length, karta: kut.karta.length, fon: kut.fon.length, band })

function keyingisi() {
  while (band < BIR_VAQTDA) {
    const shoshilinch = kut.surat.length ? kut.surat : kut.karta.length ? kut.karta : null
    const fonMumkin = kut.fon.length > 0 && !fonda
    const l = fonMumkin && (!shoshilinch || ketma >= FON_ULUSHI) ? kut.fon : shoshilinch
    if (!l) return
    band++
    if (l === kut.fon) (fonda++, (ketma = 0))
    else ketma++
    l.shift()!()
  }
}

/** Navbat to‘lgan: odamga “keyinroq urinib ko‘ring” deyiladi */
export class NavbatTola extends Error {}

/** Bosma PDF og‘ir (762 dpi): ekranda kutilganda ham bir vaqtda faqat bittasi yig‘iladi, kutayotganlar soni cheklangan */
const PDF_KUTUVCHI = 40
let pdfOxirgi: Promise<unknown> = Promise.resolve()
let pdfSoni = 0
export async function pdfda<T>(f: () => Promise<T>): Promise<T> {
  if (pdfSoni >= PDF_KUTUVCHI) throw new NavbatTola()
  pdfSoni++
  const r = pdfOxirgi.then(f, f)
  pdfOxirgi = r.catch(() => {})
  try {
    return await r
  } finally {
    pdfSoni--
  }
}

export async function navbatda<T>(f: () => Promise<T>, yol: Yol = 'fon'): Promise<T> {
  await new Promise<void>((r) => {
    kut[yol].push(r)
    keyingisi()
  })
  const tugat = izIsh(`rasm: ${yol}`)
  try {
    return await f()
  } finally {
    tugat()
    band--
    if (yol === 'fon') fonda--
    keyingisi()
  }
}
