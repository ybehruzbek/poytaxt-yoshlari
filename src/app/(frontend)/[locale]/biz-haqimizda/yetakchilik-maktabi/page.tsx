import { SHAXSLAR } from '@/components/maktab/data'
import { Royxat } from '@/components/maktab/Royxat'
import { PageCrumbs } from '@/components/site/PageCrumbs'
import type { Locale } from '@/i18n/config'
import { sahifaMeta } from '@/lib/seo'

import '../../../boshlangich.css'
import '../../../maktab.css'

const PATH = '/biz-haqimizda/yetakchilik-maktabi'

export const metadata = sahifaMeta(PATH)

/** Yoshlar yetakchisi yoki Kengash xodimi bo'lib ishlagan va keyin yuksalgan kishilar (mazmun: components/maktab/data.ts) */
export default async function Page(props: { params: Promise<{ locale: Locale }> }) {
  const { locale } = await props.params
  return (
    <div className="bt ym">
      <header className="pg-head">
        <div className="wrap">
          <PageCrumbs locale={locale} path={PATH} />
          <h1 className="h2 pg-title">Yetakchilik maktabi</h1>
        </div>
      </header>
      <section className="sec bt-sec">
        <div className="wrap">
          <Royxat items={SHAXSLAR} base={`/${locale}${PATH}`} />
        </div>
      </section>
    </div>
  )
}
