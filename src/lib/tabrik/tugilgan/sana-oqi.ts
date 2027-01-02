import { sanaTogri, yosh } from '@/lib/guvohnoma/muddat'

import { OYLAR } from './umumiy'

const ENG_KICHIK = 14
const ENG_KATTA = 70
const IKKI = (n: string) => n.padStart(2, '0')
/** Oy nomi: qisqartmasi (“yan”, “sen”) va qo‘shimchasi (“martda”) ham, kirillda yozilgani ham tushuniladi */
const KIRIL = [/^янв/, /^фев/, /^мар/, /^апр/, /^ма[йя]/, /^июн/, /^июл/, /^авг/, /^сен/, /^окт/, /^ноя/, /^дек/]
const oyTop = (s: string) => (s.length < 3 ? -1 : /^[a-z]/.test(s) ? OYLAR.findIndex((o) => s.startsWith(o) || o.startsWith(s)) : KIRIL.findIndex((r) => r.test(s)))

export type Oqilgan = { sana: string } | { xato: 'yil' | 'notogri' | 'yosh' }
/**
 * Botda yozilgan tug‘ilgan sana: 15.03.2004, 15/3/2004, 2004-03-15, 15032004, 15-mart 2004-yil, 2004-yil 15-mart.
 * Xabar sanaga o‘xshamasa — null: u oddiy savol bo‘lib, odatdagi yo‘ldan boradi.
 */
export function sanaOqi(xom: string, bugun: string): Oqilgan | null {
  const t = xom.trim().toLowerCase().replace(/[.!]+$/, '').replace(/[‘’ʻʼ`´']/g, '').replace(/\s+/g, ' ')
  if (!t || t.length > 40) return null
  let m: RegExpExecArray | null
  let q: [y: string, o: string, k: string] | null = null
  if ((m = /^(\d{1,2})\s?[./,\- ]\s?(\d{1,2})\s?[./,\- ]\s?(\d{4})(?:[- ]?(?:y(?:il)?|йил|г(?:ода?)?))?$/.exec(t)) || (m = /^(\d{2})(\d{2})(\d{4})$/.exec(t))) q = [m[3], m[2], m[1]]
  else if ((m = /^(\d{4})\s?[./\- ]\s?(\d{1,2})\s?[./\- ]\s?(\d{1,2})$/.exec(t))) q = [m[1], m[2], m[3]]
  else if ((m = /^(\d{1,2})[- ]?([a-zа-я]{3,12}),? (\d{4})(?:[- ]?(?:y(?:il)?|йил|г(?:ода?)?))?$/.exec(t)) && oyTop(m[2]) >= 0) q = [m[3], String(oyTop(m[2]) + 1), m[1]]
  else if ((m = /^(\d{4})[- ]?(?:y(?:il)?|йил|г(?:ода?)?),? (\d{1,2})[- ]?([a-zа-я]{3,12})$/.exec(t)) && oyTop(m[3]) >= 0) q = [m[1], String(oyTop(m[3]) + 1), m[2]]
  else if (/^\d{1,2}\s?[./]\s?\d{1,2}(?:\s?[./]\s?\d{2})?$/.test(t) || ((m = /^(\d{1,2})[- ]?([a-zа-я]{3,12})$/.exec(t)) && oyTop(m[2]) >= 0)) return { xato: 'yil' }
  if (!q) return null
  const sana = `${q[0]}-${IKKI(q[1])}-${IKKI(q[2])}`
  if (!sanaTogri(sana)) return { xato: 'notogri' }
  const y = yosh(sana, bugun)
  return y < ENG_KICHIK || y > ENG_KATTA ? { xato: 'yosh' } : { sana }
}
