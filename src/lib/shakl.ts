'use client'

import { type RefObject, useEffect, useRef, useSyncExternalStore } from 'react'

const obuna = () => () => {}
/** Sahifa to‘liq yuklanganmi: ungacha “Yuborish” o‘chiq turadi, aks holda brauzer shaklni o‘zi yuborib, yozilganini yo‘qotadi */
export const useTayyor = () => useSyncExternalStore(obuna, () => true, () => false)

/** Natija yoki xato ekrandan tashqarida qolmasin: `belgi` o‘zgarganda shu joyga o‘tiladi va ekran o‘qigich uni o‘qiydi */
export function useKorsat<T extends HTMLElement>(belgi: unknown): RefObject<T | null> {
  const r = useRef<T>(null)
  useEffect(() => {
    if (!belgi) return
    r.current?.scrollIntoView({ block: 'center' })
    r.current?.focus({ preventScroll: true })
  }, [belgi])
  return r
}

/** Yuborish xato bilan tugasa — birinchi noto‘g‘ri maydonga o‘tiladi */
export function useXatogaOt(form: RefObject<HTMLFormElement | null>, son: number) {
  useEffect(() => {
    if (son) form.current?.querySelector<HTMLElement>('[aria-invalid="true"], [data-xato]')?.focus()
  }, [form, son])
}

/**
 * Matn maydonlari shu oynaning o‘zida saqlanib turadi: Telegramga o‘tib qaytganda telefon sahifani qayta yuklasa, qaytadan yozilmaydi.
 * Brauzerda oyna yopilsa o‘chadi (kompyuter umumiy bo‘lishi mumkin). Telegram ichida bir kun turadi: u odamning o‘z telefoni, oyna esa
 * tez-tez yopilib qoladi. Ariza yuborilsa, ikkalasida ham o‘chadi. Surat, sana va tanlovlar saqlanmaydi.
 */
const KUN = 86_400_000
const ombor = () => ('TelegramWebviewProxy' in window ? localStorage : sessionStorage)
export function useQoralama(form: RefObject<HTMLFormElement | null>, kalit: string, maydonlar: readonly string[]) {
  const k = `shakl:${kalit}`
  useEffect(() => {
    const f = form.current
    if (!f) return
    f.setAttribute('data-qoralama', '')
    try {
      const saqlangan = JSON.parse(ombor().getItem(k) ?? '{}') as Record<string, string>
      const x = Date.now() - Number(saqlangan._v ?? Date.now()) > KUN ? {} : saqlangan
      for (const n of maydonlar) {
        const el = f.elements.namedItem(n)
        if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) || el.value || !x[n]) continue
        // React boshqaradigan maydon ham o‘zgarishni bilsin
        Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, String(x[n]).slice(0, 4000))
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }
    } catch {}
    const saqla = () => {
      try {
        const fd = new FormData(f)
        ombor().setItem(k, JSON.stringify({ ...Object.fromEntries(maydonlar.map((n) => [n, String(fd.get(n) ?? '')])), _v: String(Date.now()) }))
      } catch {}
    }
    f.addEventListener('input', saqla)
    return () => f.removeEventListener('input', saqla)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- faqat shakl ochilganda
  }, [])
  return () => {
    try {
      ombor().removeItem(k)
    } catch {}
  }
}
