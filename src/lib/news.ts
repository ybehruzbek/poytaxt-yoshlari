import type { Where } from 'payload'

import type { Media, News } from '@/payload-types'

/** Bosh sahifadagi yangilik kartasi uchun yengil ma'lumot (server va brauzerda bir xil ishlatiladi). */
export type NewsCard = {
  id: number
  slug: string
  title: string
  excerpt: string
  /** “tabrik” — tabriklar (alohida rubrika) */
  category: News['category'] | 'tabrik'
  categoryLabel: string
  date: string
  dateISO: string
  image: string
  imageAlt: string
  /** rasm nisbati (eni / bo‘yi) — saytda rasm yuklangan shaklida ko‘rinadi */
  nisbat: number
  /** rasm faylining eni (px): brauzerga kichik nusxalar ro‘yxatini tuzish uchun */
  eni?: number
  /** ko‘rishlar soni */
  korish?: number
}

const CATEGORY_LABEL: Record<News['category'], string> = {
  kengash: 'Kengash faoliyati',
  boshlangich: 'Boshlang‘ich tashkilotlar',
  imkoniyat: 'Imkoniyatlar',
  tadbir: 'Tadbir',
  maqola: 'Maqolalar',
}
export const CATEGORY_TONE: Record<News['category'] | 'tabrik', 'o' | 'g' | 'b' | 'y'> = {
  tabrik: 'y',
  kengash: 'o',
  boshlangich: 'g',
  imkoniyat: 'y',
  tadbir: 'b',
  maqola: 'o',
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']

/** "2026-11-05..." → "5-noyabr, 2026" (Toshkent vaqti bo'yicha) */
export function formatDateUz(iso: string): string {
  const d = new Date(new Date(iso).getTime() + 5 * 3600 * 1000) // UTC+5
  return `${d.getUTCDate()}-${MONTHS[d.getUTCMonth()]}, ${d.getUTCFullYear()}`
}

/**
 * Karta uçun kerakli maydonlar: röyxat sörovlari maqola matnini (content) va boşqa ağir maydonlarni
 * bazadan olmaydi va brauzerga yubormaydi.
 */
export const NEWS_CARD_SELECT = {
  title: true,
  slug: true,
  excerpt: true,
  kind: true,
  category: true,
  publishedAt: true,
  image: true,
} as const

export function toNewsCard(doc: News): NewsCard {
  const img = (typeof doc.image === 'object' ? doc.image : null) as Media | null
  return {
    id: doc.id,
    slug: doc.slug ?? String(doc.id),
    title: doc.title,
    excerpt: doc.excerpt,
    category: doc.kind === 'tabrik' ? 'tabrik' : doc.category,
    categoryLabel: doc.kind === 'tabrik' ? 'Tabriklar' : CATEGORY_LABEL[doc.category],
    date: formatDateUz(doc.publishedAt),
    dateISO: doc.publishedAt,
    image: img?.sizes?.hero?.url || img?.url || '', // kesilmagan, 1600 px gaça (kesilgan 800×500 nusxa xira körinadi)
    imageAlt: altMatn(img, doc.title),
    nisbat: nisbatOf(img),
    eni: eniOf(img),
  }
}

/** rasmning asl nisbati; o‘lchami yozilmagan bo‘lsa — plakat shabloni nisbati */
export const nisbatOf = (m: Pick<Media, 'width' | 'height'> | null | undefined) =>
  m?.width && m.height ? Math.round((m.width / m.height) * 10000) / 10000 : 1.4142

/** saytda beriladigan nusxaning (hero yoki asl fayl) eni */
export const eniOf = (m: Media | null | undefined) => (m?.sizes?.hero?.url ? m.sizes.hero.width : m?.width) ?? undefined

const harflar = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
/** Telefon va dasturlar beradigan nomlar: “photo 2026 12 24 11 41 39”, “IMG 1234”, “18 (3)” */
const FAYL_NOMI = /^(?:(?:photo|img|image|dsc|pxl|screenshot|rasm)[\s\d()_.:-]*\d[\s\d()_.:-]*(?:removebg preview)?|[\s\d()_.:-]+)$/i

/**
 * Surat tavsifi (alt). Yuklanganda fayl nomidan olingan tavsif suratda nima borligini aytmaydi —
 * uning o‘rniga yangilik sarlavhasi beriladi.
 */
export function altMatn(m: Pick<Media, 'alt' | 'filename'> | null | undefined, sarlavha: string): string {
  const alt = m?.alt?.trim() ?? ''
  if (!alt || FAYL_NOMI.test(alt)) return sarlavha
  return m?.filename && harflar(alt) === harflar(m.filename.replace(/\.[a-z0-9]+$/i, '')) ? sarlavha : alt
}

/** Rasm xizmati (next/image) beradigan nusxalar eni — next.config.ts dagi ruxsat etilgan o‘lchamlardan */
const NUSXA_ENI = [256, 560, 828, 1080]
/** Kesilmagan kichik nusxa manzili */
export const nusxa = (url: string, w: number) => `/_next/image?url=${encodeURIComponent(url)}&w=${w}&q=75`
/** srcset: kichik nusxalar va to‘liq fayl. Eni noma’lum yoki tashqi rasmda — yo‘q (brauzer `src` ni oladi) */
export function nusxalar(url: string, eni?: number): string | undefined {
  if (!eni || !url.startsWith('/api/media/file/')) return undefined
  return [...NUSXA_ENI.filter((w) => w < eni).map((w) => `${nusxa(url, w)} ${w}w`), `${url} ${eni}w`].join(', ')
}

/**
 * Saytda ko‘rinadigan yangilik sharti: e’lon qilingan va sanasi kelgan. Kelajak sanaga qo‘yilgan yangilik vaqti
 * kelguncha hech qayerda chiqmaydi. Har so‘rovda chaqiriladi — vaqt bir marta hisoblanib qolmasin.
 */
export const saytda = (hozir = new Date()): Where => ({
  and: [{ _status: { equals: 'published' } }, { publishedAt: { less_than_equal: hozir.toISOString() } }],
})

/** “Yangiliklar” ro‘yxati shuncha bo‘lak bilan olinadi */
export const YN_BIRDAN = 30

/** Bir sahifada nechta yangilik olinadi: 1 ta asosiy + 4 ta yon karta */
export const NEWS_PAGE_SIZE = 5

/** Yangiliklar va tabriklar — hamma ro‘yxatda sana bo‘yicha birga (eʼlon va kelgusi tadbirlar alohida bo‘limlarda) */
/** Bosh sahifaga tashkilot materiallaridan faqat matbuot xizmati tanlagani chiqadi */
export const BOSH_SAHIFADA: Where = { or: [{ org: { exists: false } }, { onHome: { equals: true } }] }
export const NEWS_AND_GREETINGS = { kind: { in: ['yangilik', 'tabrik'] } }
