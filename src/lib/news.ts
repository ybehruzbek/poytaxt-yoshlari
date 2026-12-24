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
}

const CATEGORY_LABEL: Record<News['category'], string> = {
  kengash: 'Kengash faoliyati',
  boshlangich: 'Boshlang‘ich tashkilotlar',
  imkoniyat: 'Imkoniyatlar',
  tadbir: 'Tadbir',
}
export const CATEGORY_TONE: Record<News['category'] | 'tabrik', 'o' | 'g' | 'b' | 'y'> = {
  tabrik: 'y',
  kengash: 'o',
  boshlangich: 'g',
  imkoniyat: 'y',
  tadbir: 'b',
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
    imageAlt: img?.alt || '',
    nisbat: nisbatOf(img),
  }
}

/** rasmning asl nisbati; o‘lchami yozilmagan bo‘lsa — plakat shabloni nisbati */
export const nisbatOf = (m: Pick<Media, 'width' | 'height'> | null | undefined) =>
  m?.width && m.height ? Math.round((m.width / m.height) * 10000) / 10000 : 1.4142

/** Bir sahifada nechta yangilik olinadi: 1 ta asosiy + 4 ta yon karta */
export const NEWS_PAGE_SIZE = 5

/** Yangiliklar va tabriklar — hamma ro‘yxatda sana bo‘yicha birga (eʼlon va kelgusi tadbirlar alohida bo‘limlarda) */
export const NEWS_AND_GREETINGS = { kind: { in: ['yangilik', 'tabrik'] } }
