import type { Metadata } from 'next'
import { notFound, permanentRedirect } from 'next/navigation'

import { PageCrumbs } from '@/components/site/PageCrumbs'
import { YangiliklarPage } from '@/components/yangiliklar/YangiliklarPage'
import { type Locale, isLocale } from '@/i18n/config'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { ichkiMeta } from '@/lib/seo'
import { rubrikalar, yangiliklar } from '@/lib/yangiliklar'

import '../../../../yangiliklar.css'

export const revalidate = 60

/** Teg sahifalari birinçi oçilişda tayyorlanib keşga olinadi (har 60 soniyada fonda yangilanadi) */
export function generateStaticParams() {
  return []
}

type Props = { params: Promise<{ locale: Locale; teg: string }> }

/** Next.js parametrni özi dekodlaydi; eski havolalar uçun xavfsiz qayta dekodlaş */
const tagOf = (raw: string) => {
  let s = raw
  try {
    s = decodeURIComponent(raw)
  } catch {
    /* notöğri kodlaş — qanday bölsa şunday */
  }
  return s.trim().slice(0, 80)
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { teg } = await props.params
  return ichkiMeta({ title: `#${tagOf(teg)} — Yangiliklar`, path: `/uz/yangiliklar/teg/${teg}` })
}

/** Teg böyiça yangiliklar: /yangiliklar/teg/Kitobxonlik */
export default async function TagRoute(props: Props) {
  const { locale, teg } = await props.params
  const tag = tagOf(teg)
  if (!tag || !isLocale(locale)) notFound()
  // teglar joriy alifboda (2026-11-28): eski yangi alifbodagi havola (teg/Yoşlar) → teg/Yoshlar
  const joriy = toJoriyAlifbo(tag)
  if (joriy !== tag) permanentRedirect(`/${encodeURIComponent(locale)}/yangiliklar/teg/${encodeURIComponent(joriy)}`)
  const [items, rubrika] = await Promise.all([yangiliklar({ locale, teg: tag }), rubrikalar(tag)])
  // yangiligi yo'q teg — bo'sh sahifa emas, 404 (qidiruv tizimlari bo'sh sahifani past baholaydi)
  if (!items.length) notFound()
  return (
    <YangiliklarPage
      items={items}
      rubrika={rubrika}
      teg={tag}
      locale={locale}
      title={`#${tag}`}
      crumbs={<PageCrumbs locale={locale} path="/yangiliklar" extra={[{ label: `#${tag}` }]} />}
    />
  )
}
