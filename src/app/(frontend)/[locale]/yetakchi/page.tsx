import type { Metadata } from 'next'

import { RahbarSahifa } from '@/components/guvohnoma/RahbarSahifa'
import { YetakchiKirish } from '@/components/guvohnoma/YetakchiKirish'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'

import '../../azolik.css'
import '../../guvohnoma.css'

export const dynamic = 'force-dynamic'
export const metadata: Metadata = { title: { absolute: 'Yoshlar yetakchisi kabineti' }, robots: { index: false, follow: false }, referrer: 'no-referrer' }

/** Yoshlar yetakchisining kabineti: koordinatorlar arizalarini ko‘rib chiqadi. Kirilmagan bo‘lsa — login oynasi. Saytning ochiq sahifalarida bu manzilga havola yo‘q. */
export default async function YetakchiRoute(props: { params: Promise<{ locale: Locale }>; searchParams: Promise<{ bolim?: string | string[] }> }) {
  const { locale } = await props.params
  const m = await sessiyaYetakchisi()
  if (m?.certToken) return <RahbarSahifa locale={locale} token={m.certToken} m={m} bolim={(await props.searchParams).bolim ?? 'koordinatorlar'} kabinet />
  return (
    <div className="az gv">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path="/boglanish/azo-bolish" extra={[{ label: 'Yoshlar yetakchisi kabineti' }]} />
          <h1 className="h2 pg-title">Yoshlar yetakchisi kabineti</h1>
        </div>
      </header>
      <section className="sec gv-sec">
        <div className="wrap">
          <YetakchiKirish />
        </div>
      </section>
    </div>
  )
}
