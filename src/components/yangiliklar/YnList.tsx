'use client'

import Link from 'next/link'

import { useRef } from 'react'

import { KorishSoni } from '@/components/site/KorishSoni'
import { MoreToggle } from '@/components/site/MoreToggle'
import { tikmi } from '@/components/site/Shakl'
import { smoothScroll } from '@/lib/scroll'
import type { Rubrika } from '@/lib/yangiliklar'

import type { YnItem } from './data'
import { Chip, Day, Img, Read, Rubrics, When, byDay, useYangiliklar } from './YnShared'

/** öngdagi lentada nečta yangilik */
const FEED = 12
/** asosiy yangilikdan keyin dastlab ko‘rinadigani va har bosishda qo‘shiladigani */
const QADAM = 6

/**
 * Yangiliklar röyxati (tasdiqlangan köriniş):
 *  - tepada rubrikalar (son bilan);
 *  - asosiy yangilik — rasm yuklangan shaklida, sarlavha uning ostida (tik rasmda — yonida);
 *  - qolgan barça yangiliklar — bitta 3 ustunli röyxat, har birida “Batafsil”;
 *    dastlab 6 ta, qolgani “Köproq körsatiş” / “Yiğiş” bilan yiğilib-oçiladi, serverdan bo‘lak-bo‘lak olinadi;
 *  - öngda “Sönggi yangiliklar”: kunlar böyiça vaqt çizigi (faqat sana).
 */
export function YnList({ items, rubrika, teg, locale, L }: { items: YnItem[]; rubrika: Rubrika[]; teg?: string; locale: string; L: string }) {
  const { cat, setCat, list, jami, yana, yig, band, xato } = useYangiliklar(items, rubrika, { teg, locale }, QADAM)
  const box = useRef<HTMLUListElement>(null)
  const href = (it: YnItem) => `${L}/${it.slug}`
  const [lead, ...rest] = list

  return (
    <section className="sec yn-a yn-a3" aria-label="Yangiliklar">
      <div className="wrap yn-a-grid">
        <div className="yn-a-main">
          <Rubrics rubrika={rubrika} cat={cat} onPick={setCat} />

          {lead && (
            <>
              <h2 className="yn-kicker">{cat === 'all' ? 'Asosiy yangilik' : lead.categoryLabel}</h2>
              <article className={`yn-a3-lead${tikmi(lead.nisbat) ? ' tik' : ''}`}>
                <Link href={href(lead)}>
                  <Img it={lead} sizes="(max-width: 1100px) 92vw, 860px" birinchi />
                  <div className="yn-a3-lead-bd">
                    <div className="yn-meta">
                      <Chip it={lead} />
                      <When it={lead} />
                      <KorishSoni n={lead.korish} />
                    </div>
                    <h3>{lead.title}</h3>
                    <Read />
                  </div>
                </Link>
              </article>
            </>
          )}

          {rest.length > 0 && (
            <ul ref={box} className="yn-a3-second" id="yn-royxat" style={{ scrollMarginTop: 120 }} aria-busy={band}>
              {rest.map((it) => (
                <li key={it.id}>
                  <article>
                    <Link href={href(it)}>
                      <Img it={it} />
                      <div className="yn-meta">
                        <span className="yn-cat">{it.categoryLabel}</span>
                        <When it={it} />
                        <KorishSoni n={it.korish} />
                      </div>
                      <h3>{it.title}</h3>
                      <Read />
                    </Link>
                  </article>
                </li>
              ))}
            </ul>
          )}
          {jami > QADAM + 1 && (
            <MoreToggle
              rest={jami - list.length}
              noun="yangilik"
              controls="yn-royxat"
              onMore={yana}
              onLess={() => {
                yig()
                smoothScroll(box.current, { block: 'start' })
              }}
            />
          )}
          {xato && <p role="alert" className="yn-xato">Yangiliklar yuklanmadi. Internet aloqasini tekshirib, qayta bosing.</p>}
        </div>

        <aside className="yn-a-feed yn-a3-feed" aria-labelledby="yn-a3-feed-h">
          <h2 className="yn-kicker" id="yn-a3-feed-h">
            So‘nggi yangiliklar
          </h2>
          {byDay(items.slice(0, FEED)).map((day) => (
            <section key={day[0].dayKey} className="yn-a3-day">
              <h3>
                <Day it={day[0]} className="" />
                <small>{day.length} ta</small>
              </h3>
              <ol>
                {day.map((it) => (
                  <li key={it.id} className={it.tone}>
                    <Link href={href(it)}>
                      <small>{it.categoryLabel}</small>
                      <span>{it.title}</span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </aside>
      </div>
    </section>
  )
}
