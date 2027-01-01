import type { ReactNode } from 'react'

import type { Rubrika } from '@/lib/yangiliklar'

import type { YnItem } from './data'
import { YnList } from './YnList'

/** “Yangiliklar” sahifasi: sarlavha + yangiliklar röyxati (rubrikalar, asosiy yangilik, yiğilib-oçiladigan röyxat, öngda lenta) */
export function YangiliklarPage({
  items,
  rubrika,
  teg,
  crumbs,
  locale,
  title = 'Yangiliklar',
}: {
  /** eng yangi bo‘lagi; qolganini ro‘yxat o‘zi oladi */
  items: YnItem[]
  rubrika: Rubrika[]
  teg?: string
  crumbs: ReactNode
  locale: string
  /** sahifa sarlavhasi (teg sahifasida — “#Teg”) */
  title?: string
}) {
  const L = `/${locale}/yangiliklar`

  return (
    <div className="yn">
      <header className="pg-head">
        <div className="wrap">
          {crumbs}
          <h1 className="h2 pg-title">{title}</h1>
        </div>
      </header>

      {items.length === 0 ? (
        <section className="sec">
          <div className="wrap">
            <div className="yn-empty" role="status">
              <b>Yangiliklar hali e’lon qilinmagan</b>
              <p>Kengash yangiliklari e’lon qilinishi bilan shu sahifada ko‘rsatiladi.</p>
            </div>
          </div>
        </section>
      ) : (
        <YnList items={items} rubrika={rubrika} teg={teg} locale={locale} L={L} />
      )}
    </div>
  )
}
