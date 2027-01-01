'use client'

import { mosmi } from '@/lib/qidir'
import Link from 'next/link'
import { type ReactNode, useEffect, useState } from 'react'

import { More } from '@/components/site/MoreBtn'

import { type Faq, FAQ_CATS, type FaqCat } from './data'
import { FaqItem } from './FaqItem'


/**
 * “Köp beriladigan savollar” sahifasi: mavzu böyiça saralaş (son bilan), qidiruv,
 * mavzular böyiça guruhlangan savollar va pastda “Boşqa savollar böyiça murojaat” bloki.
 */
export function FaqPage({ crumbs, base, faqs: FAQ }: { crumbs: ReactNode; base: string; faqs: Faq[] }) {
  const [cat, setCat] = useState<'all' | FaqCat>('all')
  const [q, setQ] = useState('')
  // “…/savollar#savol” havolasi bilan kelinganda o‘sha savol ochiq turadi
  useEffect(() => {
    const och = () => {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)))
      if (!(el instanceof HTMLDetailsElement)) return
      el.open = true
      el.scrollIntoView({ block: 'center' })
    }
    och()
    window.addEventListener('hashchange', och)
    return () => window.removeEventListener('hashchange', och)
  }, [])
  const list = FAQ.filter(
    (f) =>
      (cat === 'all' || f.cat === cat) &&
      mosmi(q, f.q, ...f.a, ...(f.li ?? []), f.oxiri),
  )

  return (
    <div className="faq">
      <header className="pg-head">
        <div className="wrap">
          {crumbs}
          <h1 className="h2 pg-title">Ko‘p beriladigan savollar</h1>
        </div>
      </header>

      <section className="sec faq-sec">
        <div className="wrap">
          <div className="faq-tools">
            <div className="chips faq-rub" role="group" aria-label="Mavzular">
              <button type="button" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>
                Barchasi <span>{FAQ.length}</span>
              </button>
              {FAQ_CATS.map((c) => (
                <button
                  key={c.k}
                  type="button"
                  aria-pressed={cat === c.k}
                  onClick={() => setCat(c.k)}
                >
                  {c.t} <span>{FAQ.filter((f) => f.cat === c.k).length}</span>
                </button>
              ))}
            </div>
            <label className="faq-search">
              <span className="sr-only">Savollardan qidirish</span>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
              <input
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Savol yoki kalit so‘z"
              />
            </label>
          </div>

          {list.length === 0 && (
            <p className="faq-none" role="status">
              Kiritilgan so‘z bo‘yicha savol topilmadi. Savolingizni quyidagi murojaat shakli orqali
              yuborishingiz mumkin.
            </p>
          )}

          {FAQ_CATS.map((c) => {
            const items = list.filter((f) => f.cat === c.k)
            if (!items.length) return null
            return (
              <section key={c.k} className="faq-grp" aria-labelledby={`faq-${c.k}`}>
                <h2 id={`faq-${c.k}`}>{c.t}</h2>
                <div className="faq-list">
                  {items.map((f) => (
                    <FaqItem key={f.id} f={f} base={base} />
                  ))}
                </div>
              </section>
            )
          })}

          <aside className="faq-ask">
            <div>
              <h2>Boshqa savollar bo‘yicha murojaat</h2>
              <p>
                Savolingizni murojaat shakli orqali yuborishingiz mumkin. Mas’ul xodim uni ko‘rib
                chiqqach, Siz bilan bog‘lanadi.
              </p>
            </div>
            <Link href={`${base}/boglanish/murojaat`} className="more-btn">
              <More>
                Batafsil<span className="sr-only">: Murojaat yuborish</span>
              </More>
            </Link>
          </aside>
        </div>
      </section>
    </div>
  )
}
