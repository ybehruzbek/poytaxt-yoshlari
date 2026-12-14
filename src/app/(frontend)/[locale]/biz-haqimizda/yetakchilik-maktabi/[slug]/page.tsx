import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { SHAXSLAR } from '@/components/maktab/data'
import { Profil } from '@/components/maktab/Profil'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { ichkiMeta } from '@/lib/seo'

import '../../../../boshlangich.css'
import '../../../../maktab.css'

const LIST = '/biz-haqimizda/yetakchilik-maktabi'

type Props = { params: Promise<{ locale: Locale; slug: string }> }

export const generateStaticParams = () => SHAXSLAR.map((x) => ({ slug: x.slug }))

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { slug } = await props.params
  const x = SHAXSLAR.find((s) => s.slug === slug)
  if (!x) return {}
  return ichkiMeta({
    title: `${x.name} — Yetakchilik maktabi`,
    description: `${x.name}: ${x.hozir}. Faoliyat yo‘li, ilmiy darajasi va mukofotlari.`,
    path: `/uz${LIST}/${slug}`,
  })
}

/** Bitta kishining sahifasi */
export default async function Page(props: Props) {
  const { locale, slug } = await props.params
  const i = SHAXSLAR.findIndex((x) => x.slug === slug)
  if (i < 0) notFound()
  return (
    <Profil
      x={SHAXSLAR[i]}
      list={`/${locale}${LIST}`}
      prev={SHAXSLAR[i - 1]}
      next={SHAXSLAR[i + 1]}
      crumbs={<PageCrumbs locale={locale} path={LIST} extra={[{ label: SHAXSLAR[i].name }]} />}
    />
  )
}
