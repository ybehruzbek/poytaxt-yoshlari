'use client'

import { useSyncExternalStore } from 'react'

/** Shu brauzerda guvohnomali a’zo kabinetiga kirgan: sayt tepasida “A’zo bo‘lish” o‘rniga “Kabinetim” chiqadi. Shaxsiy ma’lumot saqlanmaydi */
const KALIT = 'azo-kabineti'
const HODISA = 'azo:belgi'

export function azoBelgila(bor: boolean): void {
  try {
    if ((localStorage.getItem(KALIT) === '1') === bor) return
    if (bor) localStorage.setItem(KALIT, '1')
    else localStorage.removeItem(KALIT)
    window.dispatchEvent(new Event(HODISA))
  } catch {}
}
const obuna = (f: () => void) => {
  window.addEventListener(HODISA, f)
  window.addEventListener('storage', f)
  return () => {
    window.removeEventListener(HODISA, f)
    window.removeEventListener('storage', f)
  }
}
const oqi = () => {
  try {
    return localStorage.getItem(KALIT) === '1'
  } catch {
    return false
  }
}
export const useAzo = () => useSyncExternalStore(obuna, oqi, () => false)
