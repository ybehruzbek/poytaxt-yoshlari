import { RahbarPage } from '@/components/azolik/RahbarPage'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { ichkiMeta } from '@/lib/seo'

import '../../../azolik.css'

export const metadata = ichkiMeta({
  title: 'Yetakchi va koordinatorlar guvohnomasi',
  description: 'Toshkent shahridagi oliy ta’lim tashkilotlari yoshlar yetakchilari va koordinatorlari uchun guvohnoma: tasdiqlash tartibi va onlayn ariza.',
  path: '/uz/boglanish/yetakchi-guvohnomasi',
})

export default async function RahbarRoute(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  return <RahbarPage L={(h) => `/${locale}${h}`} crumbs={<PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Yetakchi va koordinatorlar' }]} />} />
}
