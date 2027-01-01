import { PageCrumbs } from '@/components/site/PageCrumbs'
import { YangiliklarPage } from '@/components/yangiliklar/YangiliklarPage'
import type { Locale } from '@/i18n/config'

import '../../yangiliklar.css'
import { sahifaMeta } from '@/lib/seo'
import { rubrikalar, yangiliklar } from '@/lib/yangiliklar'

export const revalidate = 60

export const metadata = sahifaMeta('/yangiliklar')

/** “Yangiliklar” sahifasi: barça eʼlon qilingan yangiliklar (Payload → news) */
export default async function YangiliklarRoute(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  const [items, rubrika] = await Promise.all([yangiliklar({ locale }), rubrikalar()])

  return (
    <YangiliklarPage
      items={items}
      rubrika={rubrika}
      locale={locale}
      crumbs={<PageCrumbs locale={locale} path="/yangiliklar" />}
    />
  )
}
