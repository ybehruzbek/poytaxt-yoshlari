import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import { cache } from 'react'

import config from '@payload-config'
import type { Locale } from '@/i18n/config'
import { altMatn, CATEGORY_TONE, eniOf, NEWS_AND_GREETINGS, NEWS_CARD_SELECT, nisbatOf, saytda, toNewsCard } from '@/lib/news'
import type { Author, Media, News } from '@/payload-types'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { Article, type ArticleData, type MiniNews } from '@/components/yangiliklar/Article'
import { toYnItem } from '@/components/yangiliklar/data'
import { Korildi } from '@/components/site/Korildi'
import { getOtts } from '@/lib/cms/biz'
import { yangilikSonlari } from '@/lib/material/korish'
import { reactionCounts, ratingStats } from '@/lib/news-votes'
import { JsonLd } from '@/components/site/JsonLd'
import { ichkiMeta, lotin, newsArticleLd } from '@/lib/seo'

type Props = { params: Promise<{ locale: Locale; slug: string }> }

export const revalidate = 60

/**
 * Yangilik sahifalari oldindan yiğilmaydi, lekin birinçi oçilişda tayyorlanib keşga olinadi
 * va har 60 soniyada fonda yangilanadi: keyingi foydalanuvçilar sahifani darhol oladi.
 */
export function generateStaticParams() {
  return []
}

const getNews = cache(async (slug: string, locale: Locale) => {
  const payload = await getPayload({ config })
  const res = await payload.find({
    collection: 'news',
    locale,
    depth: 2,
    limit: 1,
    where: { and: [{ slug: { equals: slug } }, saytda()] },
  })
  return res.docs[0] ?? null
})

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug, locale } = await props.params
  const doc = await getNews(slug, locale)
  if (!doc) return {}
  const img = typeof doc.image === 'object' && doc.image?.url ? doc.image.url : undefined
  // sarlavha va tavsif qidiruv uçun joriy lotin yozuvida; yagona rasmiy manzil — söröv parametrlari birlaşadi
  const m = ichkiMeta({ title: doc.title, description: doc.excerpt, path: `/uz/yangiliklar/${slug}` })
  return {
    ...m,
    // ulaşilganda maqolaning öz surati va sarlavhasi körinadi
    openGraph: {
      ...m.openGraph,
      type: 'article',
      title: lotin(doc.title),
      publishedTime: doc.publishedAt ?? undefined,
      ...(img ? { images: [{ url: img }] } : {}),
    },
  }
}

/** Matndagi sözlar soni (lexical JSON) — öqiş vaqti uçun */
function words(node: unknown): number {
  if (!node || typeof node !== 'object') return 0
  const n = node as { text?: string; children?: unknown[]; root?: unknown }
  let c = typeof n.text === 'string' ? n.text.split(/\s+/).filter(Boolean).length : 0
  if (n.root) c += words(n.root)
  if (Array.isArray(n.children)) for (const ch of n.children) c += words(ch)
  return c
}

const media = (m: News['image'] | number | null | undefined) => (m && typeof m === 'object' ? (m as Media) : null)

/** Bitta yangilik sahifasi (“Batafsil”) */
export default async function NewsPage(props: Props) {
  const { slug, locale } = await props.params
  const doc = await getNews(slug, locale)
  if (!doc) notFound()

  const card = toNewsCard(doc)
  const img = media(doc.image)
  const total = words(doc.content) + (doc.excerpt ? doc.excerpt.split(/\s+/).length : 0)

  // öxşaş (şu turkumdan) va sönggi yangiliklar, baho va reaksiyalar — bir vaqtda söraladi
  const payload = await getPayload({ config })
  const base = { collection: 'news' as const, locale, depth: 1, sort: '-publishedAt', select: NEWS_CARD_SELECT }
  const [rating, reactions, sonlar, tashkilot, same, last] = await Promise.all([
    ratingStats(doc.id),
    reactionCounts(doc.id),
    yangilikSonlari([doc.id]).then((k) => k.get(doc.id)),
    doc.org ? getOtts('uz').then((l) => l.find((o) => o.otm === doc.org)?.leader?.slug ?? null) : null,
    payload.find({ ...base, limit: 3, where: { and: [saytda(), { category: { equals: doc.category } }, { id: { not_equals: doc.id } }, NEWS_AND_GREETINGS] } }),
    payload.find({ ...base, limit: 7, where: { and: [saytda(), { id: { not_equals: doc.id } }, NEWS_AND_GREETINGS] } }),
  ])

  const a: ArticleData = {
    title: doc.title,
    catLabel: card.categoryLabel,
    tone: CATEGORY_TONE[card.category],
    date: toYnItem(card, 0).long,
    dateISO: card.dateISO,
    readMin: Math.max(1, Math.round(total / 180)),
    hero: img?.sizes?.hero?.url || img?.url || card.image,
    heroAlt: card.imageAlt,
    heroEni: card.eni,
    heroNisbat: card.nisbat,
    caption: doc.imageCaption,
    excerpt: doc.excerpt,
    content: doc.content,
    gallery: (doc.gallery ?? [])
      .map((g) => media(g as News['image']))
      .filter((m): m is Media => !!m)
      .map((m) => ({ url: m.sizes?.hero?.url || m.url || '', alt: altMatn(m, doc.title), nisbat: nisbatOf(m), eni: eniOf(m) }))
      .filter((g) => g.url),
    source: doc.source,
    url: `/${locale}/yangiliklar/${slug}`,
    id: doc.id,
    org: doc.org ? { name: `${doc.org} boshlang‘ich tashkiloti`, href: tashkilot ? `/${locale}/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/${tashkilot}` : null } : null,
    sonlar,
    author: (() => {
      if (doc.org && doc.orgAuthor) return { name: doc.orgAuthor, position: null, photo: null }
      const au = doc.author && typeof doc.author === 'object' ? (doc.author as Author) : null
      if (!au) return null
      const ph = media(au.photo as News['image'])
      return { name: au.name, position: au.position, photo: ph?.sizes?.thumb?.url || ph?.url || null }
    })(),
    tags: (doc.tags ?? []).filter(Boolean),
    rating,
    reactions,
    tagHref: (t: string) => `/${locale}/yangiliklar/teg/${encodeURIComponent(t)}`,
  }

  const korish = await yangilikSonlari([...same.docs, ...last.docs].map((n) => n.id))
  const mini = (n: (typeof last.docs)[number]): MiniNews => {
    const c = toNewsCard(n as News)
    return { href: `/${locale}/yangiliklar/${c.slug}`, title: c.title, date: toYnItem(c, 0).long, image: c.image, nisbat: c.nisbat, eni: c.eni, catLabel: c.categoryLabel, tone: CATEGORY_TONE[c.category], korish: korish.get(c.id)?.koris }
  }
  // turkumda 3 ta bölmasa — sönggilari bilan töldiriladi
  const related = [...same.docs, ...last.docs.filter((n) => !same.docs.some((x) => x.id === n.id))].slice(0, 3).map(mini)

  return (
    <>
      <JsonLd
        data={newsArticleLd({
          url: a.url,
          title: doc.title,
          description: doc.excerpt,
          image: img?.sizes?.hero?.url || img?.url || null,
          published: doc.publishedAt,
          modified: doc.updatedAt,
          author: a.author?.name,
        })}
      />
      <Korildi t="news" id={doc.id} />
      <Article
      a={a}
      crumbs={<PageCrumbs locale={locale} path="/yangiliklar" extra={[{ label: doc.title }]} />}
      related={related}
      latest={last.docs.slice(0, 6).map(mini)}
      listHref={`/${locale}/yangiliklar`}
      />
    </>
  )
}
