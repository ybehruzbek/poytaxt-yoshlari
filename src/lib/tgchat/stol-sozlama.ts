import { isBolimK } from './stol-kalit'

/** Xodimning bot sozlamalari: qaysi bo‘limdan darhol xabar keladi va kutayotganlar eslatmasi soat nechada boradi */
export type StolSozlama = { darhol: string[]; vaqt: number[] }
export const SUKUT: StolSozlama = { darhol: [], vaqt: [9, 14, 18] }
export const SOATLAR = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21]

export function sozlamaOqi(x: unknown): StolSozlama {
  if (!x || typeof x !== 'object' || Array.isArray(x)) return SUKUT
  const { darhol, vaqt } = x as Record<string, unknown>
  return {
    darhol: Array.isArray(darhol) ? darhol.filter((k): k is string => typeof k === 'string' && isBolimK(k)) : SUKUT.darhol,
    vaqt: Array.isArray(vaqt) ? SOATLAR.filter((s) => vaqt.includes(s)) : SUKUT.vaqt,
  }
}
/** Bosilgan band qo‘shiladi yoki olib tashlanadi */
export const almashtir = <T>(l: T[], x: T): T[] => (l.includes(x) ? l.filter((y) => y !== x) : [...l, x])
