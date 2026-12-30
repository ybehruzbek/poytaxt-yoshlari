import { savolShakli } from './savol-mos'
import { raqamYozilgan } from './telefon'

const RAHMAT = /^(?:(?:katta |kattakon )?(?:rahmat|raxmat)(?: (?:katta|sizga|kottakon))*|ok|okay|okey|hop|xop|xo?p mayli|mayli|tushunarli|tushundim|yahshi|yaxshi|thank you|thanks|spasibo)$/
/** Odam javob kutmaydigan yoki saytga yozilishi kerak bo‘lgan narsani yozganmi. Taxmin qilinmaydi: matn butunlay mos kelishi shart */
export function turi(matn: string): 'kod' | 'raqam' | 'rahmat' | null {
  const t = matn.trim()
  if (/^\d{3} ?\d{3}$/.test(t)) return 'kod'
  if (raqamYozilgan(t) && t.replace(/\D/g, '').length >= 9) return 'raqam'
  return t.length <= 40 && RAHMAT.test(savolShakli(t) || savolShakli(`x ${t}`).slice(2)) ? 'rahmat' : null
}
