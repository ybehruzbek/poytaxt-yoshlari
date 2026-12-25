import { tekis } from './qidir'

/** A’zo va volontyor haqidagi umumiy belgilar: jinsi, o‘qishi yoki ishi. Brauzer ham, server ham ishlatadi. */
export const JINS = [
  { v: 'erkak', t: 'Erkak' },
  { v: 'ayol', t: 'Ayol' },
] as const
export type Jins = (typeof JINS)[number]['v']

export const BAND = [
  { v: 'talaba', t: 'Talaba', shakl: 'Oliy ta’limda o‘qiyman' },
  { v: 'oquvchi', t: 'O‘quvchi', shakl: 'Maktab, kollej yoki texnikumda o‘qiyman' },
  { v: 'ishlaydi', t: 'Ishlaydi', shakl: 'Ishlayman' },
] as const
export type Band = (typeof BAND)[number]['v']

export const XORIJ = 'O‘zbekistondan tashqarida'
export const isJins = (v: unknown): v is Jins => JINS.some((x) => x.v === v)
export const isBand = (v: unknown): v is Band => BAND.some((x) => x.v === v)
export const jinsNomi = (v: unknown) => JINS.find((x) => x.v === v)?.t ?? ''
export const bandNomi = (v: unknown) => BAND.find((x) => x.v === v)?.t ?? ''

/** To‘liq ismdan (familiya birinchi) taxmin: avval otasining ismi, bo‘lmasa familiya qo‘shimchasi. Aniq bo‘lmasa — null */
export function jinsTaxmin(ism: string): Jins | null {
  const s = tekis(ism).split(' ').filter(Boolean)
  for (const x of s) {
    if (/(qizi|kizi|ovna|evna)$/.test(x)) return 'ayol'
    if (/(ogli|ugli|ovich|evich)$/.test(x)) return 'erkak'
  }
  const f = s.length > 1 && s[0].length > 4 ? s[0] : ''
  return /(ova|eva)$/.test(f) ? 'ayol' : /(ov|ev)$/.test(f) ? 'erkak' : null
}
