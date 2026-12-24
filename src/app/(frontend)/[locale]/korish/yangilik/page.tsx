import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'

import config from '@payload-config'
import type { Locale } from '@/i18n/config'
import type { MiniNews } from '@/components/yangiliklar/Article'
import { toYnItem } from '@/components/yangiliklar/data'
import { NewsPreview } from '@/components/yangiliklar/NewsPreview'
import { getUser } from '@/lib/boshqaruv/auth'
import { CATEGORY_TONE, NEWS_AND_GREETINGS, toNewsCard } from '@/lib/news'

/** Admin panel uchun: yangilikning saytdagi jonli ko'rinishi (qidiruv tizimlariga yopiq, faqat tizimga kirganlarga) */
export const metadata: Metadata = { title: 'Ko‘rinish', robots: { index: false, follow: false } }
export const dynamic = 'force-dynamic'

export default async function Page(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  if (!(await getUser())) notFound()
  // yon ustun va pastki blok saytdagidek to'lsin — haqiqiy so'nggi yangiliklar
  const payload = await getPayload({ config })
  const last = await payload.find({ collection: 'news', locale, depth: 1, sort: '-publishedAt', limit: 6, where: { and: [{ _status: { equals: 'published' } }, NEWS_AND_GREETINGS] } })
  const latest: MiniNews[] = last.docs.map((n) => {
    const c = toNewsCard(n)
    return { href: `/${locale}/yangiliklar/${c.slug}`, title: c.title, date: toYnItem(c, 0).long, image: c.image, nisbat: c.nisbat, catLabel: c.categoryLabel, tone: CATEGORY_TONE[c.category] }
  })
  return <NewsPreview locale={locale} latest={latest} />
}
