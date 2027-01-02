import type { Metadata } from 'next'
import { notFound } from 'next/navigation'

import { YoshlarKengashi } from '@/components/boshlangich/YoshlarKengashi'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import { TuzilmaKartalari } from '@/components/tuzilma/Kartalar'
import type { Locale } from '@/i18n/config'
import { getOtts } from '@/lib/cms/biz'
import { yoshlarKengashi } from '@/lib/guvohnoma/kengash'
import { tashkilotMateriallari } from '@/lib/material/tashkilot'
import { ichkiMeta } from '@/lib/seo'
import { kartaQatori, ottTuzilmalari } from '@/lib/tuzilma/baza'

import '../../../../../../boshlangich.css'
import '../../../../../../yoshlar-kengashi.css'

const LIST = '/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim'
type Props = { params: Promise<{ locale: Locale; slug: string }> }

// guvohnoma berilganda yoki bekor qilinganda darhol yangilanadi (officer-actions.ts); muddati tugaganlar soatiga bir tekshiriladi
export const revalidate = 300
export const generateStaticParams = () => [] // birinchi ochilishda yig‘iladi

const ottTop = async (locale: string, slug: string) => (await getOtts(locale)).find((x) => x.leader?.slug === slug)

export async function generateMetadata(props: Props): Promise<Metadata> {
  const { locale, slug } = await props.params
  const o = await ottTop(locale, slug)
  if (!o) return {}
  return ichkiMeta({
    title: `${o.otm} — boshlang‘ich tashkilot yoshlar kengashi`,
    description: `${o.otm} boshlang‘ich tashkiloti yoshlar kengashi tarkibi: yoshlar yetakchisi, yo‘nalish va fakultet koordinatorlari.`,
    path: `/uz${LIST}/${slug}/yoshlar-kengashi`,
  })
}

export default async function YoshlarKengashiRoute(props: Props) {
  const { locale, slug } = await props.params
  const [o, uz] = await Promise.all([ottTop(locale, slug), ottTop('uz', slug)])
  if (!o || !uz) notFound()
  const tuzilmalar = (await ottTuzilmalari(uz.otm)).filter((x) => x.status === 'qabul').sort((a, b) => b.f.ball - a.f.ball || b.size - a.size)
  return (
    <>
    <YoshlarKengashi
      o={o}
      t={await yoshlarKengashi(uz.otm)}
      yangiliklar={await tashkilotMateriallari(uz.otm)}
      asos={`/${locale}/yangiliklar`}
      crumbs={<PageCrumbs locale={locale} path={LIST} extra={[{ label: o.leader!.name, href: `${LIST}/${slug}` }, { label: 'Yoshlar kengashi' }]} />}
    />
    {tuzilmalar.length > 0 && (
      <section className="sec">
        <div className="wrap">
          <div className="sec-head"><h2 className="h2">Talabalar tuzilmalari</h2></div>
          <TuzilmaKartalari l={tuzilmalar.map(kartaQatori)} asos={`/${locale}/faoliyat/talabalar-tuzilmalari`} joysiz />
        </div>
      </section>
    )}
    </>
  )
}
