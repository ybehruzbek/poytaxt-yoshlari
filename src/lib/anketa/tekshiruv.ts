import { toJoriyAlifbo } from '@/lib/alifbo'
import { DARAJALAR, type Daraja } from '@/lib/guvohnoma/daraja'
import { sanaTogri } from '@/lib/guvohnoma/muddat'
import type { Jins } from '@/lib/shaxs'
import { telefonNorm } from '@/lib/telefon'

import { HAMMA_MAYDON, type Javoblar, korinadi, type Maydon, QADAMLAR, type Qadam, type Qiymat, variantlar } from './maydonlar'

export type Odam = { birthDate: string; gender: Jins | null; bugun: string }
export const KOP_MAX = 20
const OZ_MAX = 80 // odam o‘zi yozgan tanlov

const tartib = (d: Daraja) => DARAJALAR.findIndex((x) => x.v === d)
/** Shu bosqich uchun so‘raladigan qadamlar */
export const qadamlar = (d: Daraja): Qadam[] => QADAMLAR.filter((q) => !q.dan || tartib(d) >= tartib(q.dan))

const tekis = (s: string) => toJoriyAlifbo(s.replace(/[\u2060\u200b-\u200d\ufeff]/g, '').replace(/[ \t\u00a0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim())
/** O‘zi yozgan javob ro‘yxatdagisi bilan bir xil bo‘lsa, ro‘yxatdagi yozuvi olinadi: bazada bitta ko‘nikma ikki xil turmasin */
export function moslash(s: string, l: readonly string[]): string {
  // “2–5 ta” bilan “25 ta” bir xil emas: tinish belgisi o‘rnida bo‘shliq qoladi
  const kalit = (x: string) => x.toLocaleLowerCase('uz').replace(/['‘’ʻʼ`´“”"]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
  const t = tekis(s)
  return l.find((x) => kalit(x) === kalit(t)) ?? t.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase('uz'))
}

/** Brauzerdan kelgan javoblar: faqat ma’lum maydonlar, cheklangan uzunlikda */
export function tozala(xom: unknown): Javoblar {
  if (!xom || typeof xom !== 'object' || Array.isArray(xom)) return {}
  const x = xom as Record<string, unknown>
  const j: Javoblar = {}
  for (const m of HAMMA_MAYDON) {
    const v = Object.hasOwn(x, m.k) ? x[m.k] : undefined
    if (m.tur === 'kop') {
      if (!Array.isArray(v)) continue
      const l = variantlar(m, j)
      const t = [...new Set(v.filter((y): y is string => typeof y === 'string' && !!y.trim()).map((y) => moslash(y.slice(0, OZ_MAX), l)))].slice(0, KOP_MAX)
      if (t.length) j[m.k] = t
    } else if (typeof v === 'string' && v.trim()) {
      const s = v.slice(0, m.max ?? OZ_MAX * 2)
      j[m.k] = m.k === 'seriya' ? s.trim().toUpperCase() : m.raqam || m.tur === 'sana' ? s.trim() : m.tur === 'telefon' ? (telefonNorm(s) ?? s.trim()) : m.tur === 'tanlov' ? moslash(s.slice(0, OZ_MAX), variantlar(m, j)) : tekis(s)
    }
  }
  return j
}

const bor = (v: Qiymat | undefined) => (Array.isArray(v) ? v.length > 0 : !!v)

/** JSHSHIR: birinchi raqam asr va jins (3, 4 — XX asr; 5, 6 — XXI asr; toq — erkak), keyingi oltitasi tug‘ilgan sana */
export function jshshirXatosi(s: string, o: Pick<Odam, 'birthDate' | 'gender'>): string | null {
  if (!/^[1-6]\d{13}$/.test(s)) return 'JSHSHIR 14 ta raqamdan iborat. Hujjatingizdan ko‘chirib yozing.'
  const asr = { 1: '18', 2: '18', 3: '19', 4: '19', 5: '20', 6: '20' }[s[0]]
  const sana = `${asr}${s.slice(5, 7)}-${s.slice(3, 5)}-${s.slice(1, 3)}`
  if (o.birthDate && sana !== o.birthDate) return 'JSHSHIR tug‘ilgan sanangizga mos emas. Raqamni tekshiring. Sanangiz xato bo‘lsa, avval uni “Ma’lumotlarim” bo‘limida tuzating.'
  if (o.gender && (Number(s[0]) % 2 ? 'erkak' : 'ayol') !== o.gender) return 'JSHSHIR ma’lumotingizdagi jinsga mos emas. Raqamni tekshiring.'
  return null
}

function maydonXatosi(m: Maydon, j: Javoblar, o: Odam): string | null {
  const v = j[m.k]
  if (!bor(v)) return m.ixtiyoriy ? null : m.tur === 'kop' ? 'Kamida bittasini tanlang yoki o‘zingiz yozing.' : m.tur === 'tanlov' ? 'Tanlang yoki o‘zingiz yozing.' : 'To‘ldiring.'
  if (Array.isArray(v)) return null
  if (m.qatiy && !variantlar(m, j).includes(v)) return 'Ro‘yxatdan tanlang.'
  if (m.k === 'seriya') return /^[A-Z]{2}$/.test(v) ? null : 'Seriya ikkita lotin harfidan iborat, masalan: AA.'
  if (m.k === 'jshshir') return jshshirXatosi(v, o)
  if (m.k === 'bitirish') return Number(v) >= 1990 && Number(v) <= Number(o.bugun.slice(0, 4)) + 10 ? null : 'Yilni to‘g‘ri yozing.'
  if (m.raqam && !/^\d+$/.test(v)) return 'Faqat raqam yozing.'
  if (m.tur === 'telefon') return telefonNorm(v) ? null : 'Telefon raqamini to‘liq yozing, masalan: +998 90 123 45 67.'
  if (m.tur === 'sana') {
    if (!sanaTogri(v)) return 'Kun, oy va yilni tanlang.'
    if (m.k === 'berilgan') return v > o.bugun || v < o.birthDate ? 'Berilgan sanani tekshiring.' : null
    if (m.k === 'muddat') return v <= o.bugun ? 'Hujjatingiz muddati tugagan. Amaldagi hujjatni kiriting.' : null
  }
  return m.min && v.length < m.min ? (m.raqam || m.max === m.min ? `${m.min} ta belgi bo‘lishi kerak.` : `Kamida ${m.min} ta belgi yozing.`) : null
}

/**
 * Qadam yoki butun anketadagi xatolar. `saqlangan` — bazada turgan maxfiy maydonlar: ular brauzerga qaytarilmaydi,
 * odam qayta yozmasa, avvalgisi qoladi.
 */
export function xatolar(q: Qadam[], j: Javoblar, o: Odam, saqlangan: ReadonlySet<string> = new Set()): Record<string, string> {
  const x: Record<string, string> = {}
  for (const m of q.flatMap((y) => y.b.flatMap((b) => b.m))) {
    if (!korinadi(m, j) || (!bor(j[m.k]) && saqlangan.has(m.k))) continue
    const e = maydonXatosi(m, j, o)
    if (e) x[m.k] = e
  }
  return x
}

/** Sharti bajarilmagan savolning eski javobi saqlanmaydi (“Ishlamayman” tanlansa, tashkilot nomi qolmaydi) */
export const ortiqchasiz = (j: Javoblar): Javoblar => Object.fromEntries(HAMMA_MAYDON.filter((m) => j[m.k] !== undefined && korinadi(m, j)).map((m) => [m.k, j[m.k]]))
export const yoshi = (birthDate: string, bugun: string) => Number(bugun.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (bugun.slice(5) < birthDate.slice(5) ? 1 : 0)
