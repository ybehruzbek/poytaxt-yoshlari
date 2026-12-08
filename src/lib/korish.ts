import type { News } from '@/payload-types'

/* Yangilikning jonli ko'rinishi: admin panel ↔ /uz/korish/yangilik (iframe) o'rtasidagi xabarlar */

/** Admin paneldagi shakldan keladigan (hali saqlanmagan) yangilik ma'lumoti */
export type PreviewData = {
  title: string
  category: News['category']
  catLabel: string
  publishedAt: string
  image: { url: string; alt: string } | null
  caption: string
  excerpt: string
  content: unknown
  gallery: { url: string; alt: string }[]
  source: string
  author: { name: string; position: string } | null
  tags: string[]
}

export const PREVIEW_MSG = 'yk-yangilik-korish'
export const PREVIEW_READY = 'yk-yangilik-korish-tayyor'
