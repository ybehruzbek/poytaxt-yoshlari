'use client'

import { usePathname } from 'next/navigation'
import { useEffect } from 'react'

import { toYangiAlifbo } from '@/lib/alifbo'
import { RU_ZONA, type Til, TIL_COOKIE, TIL_EVENT } from '@/lib/til/til'

import './alifbo.css'

/**
 * Alifbo almashtirgichi (faqat o'zbekcha sahifalarda). Sayt matni joriy lotin alifbosida keladi;
 * tashrif buyuruvchi “Yangi alifbo”ni tanlasa, sahifadagi barcha matn shu yerda — brauzerda —
 * yangi alifboga o'giriladi (toYangiAlifbo, src/lib/alifbo.ts). Tanlov localStorage'da saqlanadi.
 *
 * Asl matn har bir tugunda saqlanadi — “Joriy alifbo”ga qaytilganda sahifa qayta yuklanmaydi.
 * Odam yozgan matn (xabar, fayl nomi) ruschaga tarjima qilinmaydi, faqat alifbosi moslanadi: data-asl.
 * O'girilmaydi: kiritish maydonlari, kod, data-alifbo="off" belgili joylar.
 * Sahifa chizilishidan oldin <head> dagi ALIFBO_GATE skripti tanlovni o'qib, “abc-wait” sinfi bilan
 * matnni bir lahza yashiradi — joriy alifbodagi matn ko'rinib qolmaydi.
 */
export const ALIFBO_KEY = 'alifbo'
export const ALIFBO_EVENT = 'alifbo-change'
export type AlifboTur = 'joriy' | 'yangi'

/** Telegram ichida yozuv doim yangi alifboda, saytda esa tanlov odamniki */
export function getAlifbo(): AlifboTur {
  if ('TelegramWebviewProxy' in window) return 'yangi'
  try {
    return localStorage.getItem(ALIFBO_KEY) === 'yangi' ? 'yangi' : 'joriy'
  } catch {
    return 'joriy'
  }
}

export function setAlifbo(v: AlifboTur) {
  try {
    if (v === 'yangi') localStorage.setItem(ALIFBO_KEY, 'yangi')
    else localStorage.removeItem(ALIFBO_KEY)
  } catch {
    // saqlab bo'lmasa ham joriy sahifada almashadi
  }
  window.dispatchEvent(new CustomEvent(ALIFBO_EVENT, { detail: v }))
}

/** Bot, kabinet va ariza shakllari uchun tanlangan til (cookie: server ham o‘qiydi) */
export const joriyTil = (): Til => (new RegExp(`(?:^|; )${TIL_COOKIE}=ru`).test(document.cookie) ? 'ru' : 'uz')
export function tilQoy(til: Til) {
  document.cookie = `${TIL_COOKIE}=${til}; path=/; max-age=31536000; samesite=lax${location.protocol === 'https:' ? '; secure' : ''}`
  window.dispatchEvent(new Event(TIL_EVENT))
}
/** Hozirgi o‘girish: joriy alifboda qolsa — null. Ruscha lug‘at faqat kerak bo‘lganda yuklanadi */
let ogir: ((s: string) => string) | null = null
let uzbekcha = (s: string) => s
/** Typograf qator bo‘linmasligi uchun almashtirgan belgilar */
const tekis = (s: string) => s.replace(/\u00a0/g, ' ').replace(/\u2011/g, '-').replace(/\u2060/g, '')
/** Tashkilot nomlari. Tanlash ro‘yxatlarida o‘zbekcha qoladi: odam u yerda nomni o‘zbekcha yozib qidiradi */
let joyRu: ((s: string) => string | null) | null = null

/** Ruscha sahifada namuna rasmlari ham ruschasiga almashadi: <img data-ru-src> */
const rasmAsl = new Map<HTMLImageElement, [string, string]>()
function rasmlar(root: ParentNode, ru: boolean) {
  if (!ru) {
    for (const [i, [src, set]] of rasmAsl) [i.srcset, i.src] = [set, src]
    return rasmAsl.clear()
  }
  root.querySelectorAll<HTMLImageElement>('img[data-ru-src]').forEach((i) => {
    if (rasmAsl.has(i)) return
    rasmAsl.set(i, [i.src, i.srcset])
    i.srcset = ''
    i.src = i.dataset.ruSrc!
  })
}

const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'CODE', 'PRE', 'NOSCRIPT'])
const ATTRS = ['alt', 'title', 'placeholder', 'aria-label', 'aria-description', 'label']

/** Tugunning joriy alifbodagi asl matni va unga mos o'girilgan matn */
type Asl = { joriy: string; yangi: string }
const textAsl = new WeakMap<Text, Asl>()
const attrAsl = new WeakMap<Element, Record<string, Asl>>()
/** O'girilgan elementlar (qaytarish uchun); uzilganlari qaytishda tashlab yuboriladi */
const touched = new Set<Text | Element>()

const skipEl = (el: Element | null) => !el || SKIP.has(el.tagName) || !!el.closest('[data-alifbo="off"],[contenteditable]')

function convText(node: Text) {
  if (skipEl(node.parentElement)) return
  const cur = node.data
  const prev = textAsl.get(node)
  // React matnni yangilagan bo'lsa — yangi asl matn
  if (prev && cur === prev.yangi) return
  if (prev && tekis(cur) === tekis(prev.yangi)) return void (prev.yangi = cur)
  // tor joyda (telefon menyusi) ruschasi qisqaroq yoziladi: data-ru
  const asl = !!node.parentElement?.closest('[data-asl]')
  const yangi = asl ? uzbekcha(cur) : (document.documentElement.lang === 'ru' && node.parentElement?.dataset.ru) || (joyRu && !node.parentElement?.closest('[role=listbox],select') && joyRu(cur)) || ogir!(cur)
  if (yangi === cur) return
  // qiymati yozilmagan variantda qiymat — matnning o‘zi: shaklda joriy alifbodagisi yuborilaveradi
  const p = node.parentElement
  if (p instanceof HTMLOptionElement && !p.hasAttribute('value')) p.setAttribute('value', p.value)
  textAsl.set(node, { joriy: cur, yangi })
  touched.add(node)
  node.data = yangi
}

function convAttrs(el: Element) {
  if (el.closest('[data-alifbo="off"],[contenteditable]')) return // maydonning o‘zi emas, undagi namuna (placeholder) o‘giriladi
  for (const a of ATTRS) {
    const cur = el.getAttribute(a)
    if (!cur) continue
    const rec = attrAsl.get(el) ?? {}
    if (rec[a] && rec[a].yangi === cur) continue
    const yangi = el.closest('[data-asl]') ? uzbekcha(cur) : ogir!(cur)
    if (yangi === cur) continue
    rec[a] = { joriy: cur, yangi }
    attrAsl.set(el, rec)
    touched.add(el)
    el.setAttribute(a, yangi)
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) return convText(root as Text)
  if (root.nodeType !== Node.ELEMENT_NODE) return
  const el = root as Element
  convAttrs(el)
  el.querySelectorAll(ATTRS.map((a) => `[${a}]`).join(',')).forEach(convAttrs)
  const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  let n: Node | null
  while ((n = w.nextNode())) convText(n as Text)
}

/** Joriy alifboga qaytarish: faqat biz o'girgan va o'shandan beri o'zgarmagan matnlar */
function restore() {
  for (const t of touched) {
    if (t instanceof Text) {
      const a = textAsl.get(t)
      if (a && t.data === a.yangi) t.data = a.joriy
      textAsl.delete(t)
    } else {
      const rec = attrAsl.get(t)
      if (rec) for (const [k, a] of Object.entries(rec)) if (t.getAttribute(k) === a.yangi) t.setAttribute(k, a.joriy)
      attrAsl.delete(t)
    }
  }
  touched.clear()
}

export function Alifbo() {
  const yol = usePathname()
  const ruZona = RU_ZONA.test(yol)
  useEffect(() => {
    const html = document.documentElement
    let mo: MutationObserver | null = null
    let holat = ''
    let tugadi = false

    const off = () => {
      mo?.disconnect()
      mo = null
      restore()
      rasmlar(document, false)
      ogir = null
      joyRu = null
    }
    const on = () => {
      // <head> — sahifa sarlavhasi (brauzer varag'i) ham; boshqa sahifaga o'tilganda Next.js uni yangilaydi
      walk(document.head)
      walk(document.body)
      mo = new MutationObserver((list) => {
        for (const m of list) {
          if (m.type === 'characterData') convText(m.target as Text)
          else if (m.type === 'attributes') convAttrs(m.target as Element)
          else m.addedNodes.forEach((n) => (walk(n), document.documentElement.lang === 'ru' && n instanceof Element && rasmlar(n, true)))
        }
      })
      const opts = { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }
      mo.observe(document.head, opts)
      mo.observe(document.body, opts)
    }
    const qoy = async () => {
      const abc = getAlifbo()
      const til = ruZona ? joriyTil() : 'uz'
      const yangiHolat = `${til}:${abc}`
      if (yangiHolat === holat) return
      holat = yangiHolat
      const lugat = til === 'ru' ? await import('@/lib/til/ruscha').catch(() => null) : null
      if (tugadi || holat !== yangiHolat) return
      off()
      html.lang = lugat ? 'ru' : 'uz'
      if (abc === 'yangi') html.setAttribute('data-alifbo', 'yangi')
      else html.removeAttribute('data-alifbo')
      const uz = abc === 'yangi' ? toYangiAlifbo : (s: string) => s
      uzbekcha = uz
      joyRu = lugat?.tashkilotRu ?? null
      ogir = lugat ? (s) => lugat.ruscha(s) ?? uz(s) : abc === 'yangi' ? toYangiAlifbo : null
      if (ogir) on()
      if (lugat) rasmlar(document, true)
      html.classList.remove('abc-wait')
    }
    void qoy()
    // bot tugmasidagi ?til=ru bir marta qo‘llanadi: keyin tanlangan til sahifa yangilanganda eskisiga qaytmasin
    if (ruZona && new URL(location.href).searchParams.has('til'))
      setTimeout(() => {
        const u = new URL(location.href)
        u.searchParams.delete('til')
        window.history.replaceState(null, '', u) // null: Next.js o‘z manzilini ham yangilaydi, aks holda eskisini qaytarib qo‘yadi
      })

    window.addEventListener(ALIFBO_EVENT, qoy)
    window.addEventListener(TIL_EVENT, qoy)
    return () => {
      tugadi = true
      window.removeEventListener(ALIFBO_EVENT, qoy)
      window.removeEventListener(TIL_EVENT, qoy)
      off()
    }
  }, [ruZona])
  return null
}
