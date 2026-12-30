import Link from 'next/link'

import { More } from '@/components/site/MoreBtn'

import type { Faq } from './data'

const SAYT = 'https://yoshkent.uz/uz/'
/** Javobdagi to‘liq manzillar havolaga aylanadi: o‘z sahifalarimiz shu tilda ochiladi, boshqasi yangi oynada */
function Matn({ t, base }: { t: string; base: string }) {
  return t.split(/(https:\/\/[^\s<>“”]*[^\s<>“”.,;:!?)])/).map((x, i) =>
    i % 2 === 0 ? (
      x
    ) : x.startsWith(SAYT) ? (
      <Link key={i} href={`${base}/${x.slice(SAYT.length)}`}>
        {x.slice(8)}
      </Link>
    ) : (
      <a key={i} href={x} target="_blank" rel="noopener noreferrer">
        {x.slice(8)}
      </a>
    ),
  )
}

/**
 * Bitta savol-javob: <details> (JS'siz ham oçiladi, klaviatura bilan işlaydi).
 * `base` — til prefiksi (/uz).
 */
export function FaqItem({ f, base }: { f: Faq; base: string }) {
  return (
    <details className="faq-it" id={f.id}>
      <summary>
        <span className="faq-q">{f.q}</span>
        <span className="faq-ic" aria-hidden="true" />
      </summary>
      <div className="faq-a">
        {f.a.map((p) => (
          <p key={p}>
            <Matn t={p} base={base} />
          </p>
        ))}
        {f.li && (
          <ul>
            {f.li.map((x) => (
              <li key={x}>
                <Matn t={x} base={base} />
              </li>
            ))}
          </ul>
        )}
        {f.oxiri && (
          <p>
            <Matn t={f.oxiri} base={base} />
          </p>
        )}
        {f.more && (
          <Link href={`${base}${f.more.href}`} className="more-btn">
            <More>
              Batafsil<span className="sr-only">{`: ${f.more.label}`}</span>
            </More>
          </Link>
        )}
      </div>
    </details>
  )
}
