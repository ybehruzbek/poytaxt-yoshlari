'use client'

import { useEffect } from 'react'

import { toYangiAlifbo } from '@/lib/alifbo'

type Maydon = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
const maydonmi = (x: unknown): x is Maydon => x instanceof HTMLInputElement || x instanceof HTMLSelectElement || x instanceof HTMLTextAreaElement

/** [o‘zbekcha, ruscha] */
function yozuv(e: Maydon): [string, string] {
  const v = e.validity
  const son = (k: 'minLength' | 'maxLength') => (e instanceof HTMLSelectElement ? 0 : e[k])
  const chek = (k: 'min' | 'max') => (e instanceof HTMLInputElement ? e[k] : '')
  if (v.valueMissing) {
    if (e instanceof HTMLSelectElement) return ['Ro‘yxatdan tanlang.', 'Выберите из списка.']
    if (e.type === 'checkbox') return ['Davom etish uchun belgilang.', 'Отметьте, чтобы продолжить.']
    if (e.type === 'radio') return ['Bittasini tanlang.', 'Выберите один вариант.']
    if (e.type === 'file') return ['Faylni tanlang.', 'Выберите файл.']
    return ['Bu maydonni to‘ldiring.', 'Заполните это поле.']
  }
  if (v.typeMismatch) return e.type === 'email' ? ['Elektron pochta manzilini to‘g‘ri yozing.', 'Введите правильный адрес электронной почты.'] : ['Havolani to‘liq yozing: https:// bilan.', 'Введите ссылку полностью, с https://.']
  if (v.tooShort) return [`Kamida ${son('minLength')} ta belgi yozing.`, `Минимум знаков: ${son('minLength')}.`]
  if (v.tooLong) return [`${son('maxLength')} ta belgidan oshmasin.`, `Максимум знаков: ${son('maxLength')}.`]
  if (v.rangeUnderflow) return [`Eng kichik qiymat: ${chek('min')}.`, `Минимальное значение: ${chek('min')}.`]
  if (v.rangeOverflow) return [`Eng katta qiymat: ${chek('max')}.`, `Максимальное значение: ${chek('max')}.`]
  if (v.badInput) return ['Faqat son yozing.', 'Введите число.']
  return ['Qiymatni to‘g‘ri kiriting.', 'Введите правильное значение.']
}

/** Brauzerning “Заполните это поле” kabi ogohlantirishlari brauzer tilida emas, sahifa tilida va alifbosida chiqadi */
export function ShaklOgohi() {
  useEffect(() => {
    // o‘zimiz qo‘ygan yozuv maydonni “xato” holatda ushlab qolmasin
    const tozala = (e: Event) => {
      if (maydonmi(e.target) && e.target.validity.customError) e.target.setCustomValidity('')
    }
    const xato = (e: Event) => {
      const x = e.target
      if (!maydonmi(x)) return
      x.setCustomValidity('')
      if (x.validity.valid) return
      const [uz, ru] = yozuv(x)
      const h = document.documentElement
      x.setCustomValidity(h.lang === 'ru' ? ru : h.dataset.alifbo === 'yangi' ? toYangiAlifbo(uz) : uz)
    }
    const bosildi = (e: MouseEvent) => {
      const t = e.target instanceof Element ? e.target.closest('button,input[type=submit]') : null
      const f = t && 'form' in t ? (t.form as HTMLFormElement | null) : null
      if (f) for (const x of f.elements) if (maydonmi(x) && x.validity.customError) x.setCustomValidity('')
    }
    document.addEventListener('invalid', xato, true)
    document.addEventListener('input', tozala, true)
    document.addEventListener('change', tozala, true)
    document.addEventListener('click', bosildi, true)
    return () => {
      document.removeEventListener('invalid', xato, true)
      document.removeEventListener('input', tozala, true)
      document.removeEventListener('change', tozala, true)
      document.removeEventListener('click', bosildi, true)
    }
  }, [])
  return null
}
