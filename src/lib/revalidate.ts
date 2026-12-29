import { revalidatePath, revalidateTag } from 'next/cache'
import type { CollectionAfterChangeHook, CollectionAfterDeleteHook, GlobalAfterChangeHook } from 'payload'

import { locales } from '@/i18n/config'

/**
 * Panelda saqlangan o‘zgarish saytda darhol ko‘rinadi: ochiq sahifalarning keshi butunlay bo‘shatiladi va har bir sahifa
 * keyingi kirishda bazadan qayta chiziladi. Sahifalar bitta-bitta sanab chiqilmaydi: bitta yozuv (masalan, savol-javob yoki aloqa
 * raqami) ko‘p sahifada chiqadi va ro‘yxatdan tushib qolgani eski holicha turib qolardi.
 * So‘rovdan tashqarida (seed skripti, taymer) Next xato beradi: sahifa 60 soniyalik muddati bo‘yicha o‘zi yangilanadi.
 */
export function saytniYangila() {
  try {
    revalidatePath('/(frontend)/[locale]', 'layout')
  } catch {
    /* so‘rovdan tashqarida */
  }
}

/** Töplam uçun: saqlaş va öçirişda */
export function yangilash() {
  const afterChange: CollectionAfterChangeHook = ({ doc }) => {
    saytniYangila()
    return doc
  }
  const afterDelete: CollectionAfterDeleteHook = ({ doc }) => {
    saytniYangila()
    return doc
  }
  return { afterChange: [afterChange], afterDelete: [afterDelete] }
}

/** Yagona sahifa (global) uçun */
export function yangilashGlobal() {
  const afterChange: GlobalAfterChangeHook = ({ doc, global }) => {
    // server keşidagi maʼlumot (lib/cms/sahifalar.ts) — keyingi sörovda bazadan qayta olinadi
    try {
      revalidateTag(`global:${global.slug}`, { expire: 0 })
    } catch {
      /* söröv taşqarisida — keş bir soatda özi yangilanadi */
    }
    saytniYangila()
    return doc
  }
  return { afterChange: [afterChange] }
}

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

/** “Saytda köriş” tugmasi uçun manzil */
export const saytManzil = (path: string, locale?: string | null) =>
  `${SITE}/${locale && (locales as readonly string[]).includes(locale) ? locale : 'uz'}${path === '/' ? '' : path}`
