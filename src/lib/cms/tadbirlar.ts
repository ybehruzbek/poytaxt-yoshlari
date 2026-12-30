import 'server-only'

import { getPayload } from 'payload'
import { cache } from 'react'

import config from '@payload-config'
import { TG } from '@/components/faoliyat/types'
import { nisbatOf, saytda, toNewsCard } from '@/lib/news'
import type { News } from '@/payload-types'

import { iso, mediaUrl, type Rel } from './util'

/** Yaqin tadbir: bosh sahifa, tadbirlar taqvimi va shaxsiy kabinet bir xil ro‘yxatni ko‘rsatadi */
export type YaqinTadbir = {
  /** “news-840” yoki “events-12” */
  key: string
  /** kanaldagi post raqami; bo‘lmasa — manfiy yozuv raqami (takrorlanmaydi) */
  id: number
  title: string
  place: string
  summary: string
  /** YYYY-MM-DD, Toshkent vaqti */
  date: string
  /** boshlanish vaqti (ISO); “Tadbirlar” to‘plamida faqat kun bor */
  start?: string
  img: string
  eni?: number
  /** rasm nisbati (eni / bo‘yi): poster tik yoki yotiqligicha, kesilmasdan chiqadi */
  nisbat: number
  href: string
  /** Telegram kanalidagi post: yangi oynada ochiladi */
  tashqi: boolean
}

const nom = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')

/**
 * Kelgusi tadbirlar ikki joyda kiritiladi: yangilik turi “Kelgusi tadbir” va “Faoliyat → Tadbirlar”.
 * Ikkalasi shu yerda birlashtiriladi, bir tadbir ikki marta chiqmaydi; eng yaqini birinchi.
 */
export const getYaqinTadbirlar = cache(async (locale = 'uz'): Promise<YaqinTadbir[]> => {
  const payload = await getPayload({ config })
  const hozir = new Date()
  const [yangilik, tadbir] = await Promise.all([
    payload.find({
      collection: 'news',
      locale: locale as 'uz',
      depth: 1,
      limit: 100,
      pagination: false,
      sort: 'eventDate',
      where: { and: [saytda(hozir), { kind: { equals: 'tadbir' } }, { eventDate: { greater_than_equal: hozir.toISOString() } }] },
      select: { title: true, slug: true, excerpt: true, kind: true, category: true, publishedAt: true, image: true, eventDate: true, eventPlace: true, tgId: true },
    }),
    payload.find({
      collection: 'events',
      locale: locale as 'uz',
      fallbackLocale: 'uz',
      depth: 1,
      limit: 100,
      pagination: false,
      sort: 'date',
      overrideAccess: false,
      // Toshkent kuni UTC dan oldin boshlanadi: bir kun zaxira bilan olinadi, aniq kun pastda solishtiriladi
      where: { date: { greater_than_equal: new Date(hozir.getTime() - 86400_000).toISOString() } },
    }),
  ])
  const a: YaqinTadbir[] = yangilik.docs.map((d) => {
    const c = toNewsCard(d as News)
    return {
      key: `news-${d.id}`,
      id: d.tgId ?? -d.id,
      title: c.title,
      place: d.eventPlace || 'Toshkent shahri',
      summary: '',
      date: iso(d.eventDate),
      start: d.eventDate as string,
      img: c.image,
      eni: c.eni,
      nisbat: c.nisbat,
      href: `/${locale}/yangiliklar/${c.slug}`,
      tashqi: false,
    }
  })
  const b: YaqinTadbir[] = tadbir.docs
    .map((e) => ({
      key: `events-${e.id}`,
      id: e.post ?? -e.id,
      title: e.title,
      place: e.place ?? '',
      summary: e.summary,
      date: iso(e.date),
      img: mediaUrl(e.img as Rel, 'hero'),
      nisbat: nisbatOf(typeof e.img === 'object' ? e.img : null),
      href: e.post ? TG(e.post) : `/${locale}/faoliyat/tadbirlar`,
      tashqi: !!e.post,
    }))
    .filter((e) => e.date >= iso(hozir) && !a.some((x) => x.id === e.id || (x.date === e.date && nom(x.title) === nom(e.title))))
  return [...a, ...b].sort((x, y) => (x.start ?? x.date).localeCompare(y.start ?? y.date))
})
