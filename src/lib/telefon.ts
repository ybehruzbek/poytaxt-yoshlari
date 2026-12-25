import { lotin } from './qidir'

/**
 * Telefon raqami bitta shaklda: bazada +998901234567, ekranda +998 90 123 45 67.
 * O‘zbekiston raqami kodsiz (90 123 45 67) yoki 0 bilan yozilsa ham qabul qilinadi; xorijiy raqam “+” bilan yoziladi.
 */
export function telefonNorm(xom: string): string | null {
  const t = xom.trim()
  if (t.length > 32 || !/^[+\d\s().-]+$/.test(t)) return null
  let d = t.replace(/\D/g, '')
  const xalqaro = t.startsWith('+') || d.startsWith('00')
  d = d.replace(/^00/, '')
  if (/^998998\d{9}$/.test(d)) d = d.slice(3) // kod ikki marta yozilgan
  if (/^0\d{9}$/.test(d)) d = d.slice(1)
  if (d.length === 9) return `+998${d}`
  if (d.startsWith('998')) return d.length === 12 ? `+${d}` : null
  return xalqaro && /^[1-9]\d{9,14}$/.test(d) ? `+${d}` : null
}

/** Ekrandagi ko‘rinishi; raqam satr oxirida bo‘linmaydi. Tanib bo‘lmagan raqam o‘zgarishsiz qaytadi. */
export function telefonKorinish(xom: string | null | undefined): string {
  const n = telefonNorm(xom ?? '')
  const m = /^\+998(\d\d)(\d{3})(\d\d)(\d\d)$/.exec(n ?? '')
  return m ? `+998 ${m[1]} ${m[2]} ${m[3]} ${m[4]}`.replace(/ /g, '\u00a0') : (n ?? xom ?? '')
}

/** Paneldagi qidiruv: “90 123 45 67” kabi yozilgan raqam bazadagi shaklga, “@nom” esa nomga keltiriladi; kirill lotinga o‘giriladi, apostrofning istalgan turi mos keladi (_ — SQL’da bitta istalgan belgi) */
export function qidiruvMatni(q: string): string {
  const t = q.trim().replace(/^@/, '')
  return /^\+?[\d\s()]+$/.test(t) && t.replace(/\D/g, '').length >= 4 ? t.replace(/[\s()]/g, '') : lotin(t).replace(/['‘’ʻʼ`´]/g, '_')
}
