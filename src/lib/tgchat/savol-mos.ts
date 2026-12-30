import { tekis } from '@/lib/qidir'

/** Salomlashuv va iltimos savolning mazmunini o‘zgartirmaydi */
const BOSH = /^(?:(?:assalomu alaykum|assalomu aleykum|assalom|salom|hayrli kun|iltimos) )+/
const OXIR = /(?: (?:iltimos|rahmat))+$/

/** Taqqoslash uchun yagona shakl: harf katta-kichikligi, apostrof, tinish belgisi, kirill va yangi alifbo farq qilmaydi */
export const savolShakli = (s: string) =>
  tekis(s)
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(BOSH, '')
    .replace(OXIR, '')

/**
 * Odam yozgan matn ro‘yxatdagi savolga AYNAN mosmi. Taxmin qilinmaydi: o‘xshash, qisman yoki ikki savolga birdan mos kelgan
 * matn “topilmadi” hisoblanadi va suhbat xodimga boradi.
 */
export function mosSavol<T extends { q: string; sorash: string[] }>(matn: string, savollar: T[]): T | null {
  const m = matn.length <= 300 ? savolShakli(matn) : ''
  if (!m) return null
  const l = savollar.filter((f) => [f.q, ...f.sorash].some((x) => savolShakli(x) === m))
  return l.length === 1 ? l[0] : null
}
