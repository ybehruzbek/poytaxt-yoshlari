/* eslint-disable @next/next/no-img-element -- suratlar o‘z yo‘limizdan kichraytirilgan holda keladi (/api/kengash) */
import Link from 'next/link'
import type { ReactNode } from 'react'

import { Rasm } from '@/components/yangiliklar/Rasm'
import { CATEGORY_TONE, type NewsCard } from '@/lib/news'

import { ottTuri } from '@/lib/guvohnoma/kengash-nomi'
import type { Azo, YoshlarKengashi as Tarkib } from '@/lib/guvohnoma/kengash'

import type { Otm } from './data'

const Soya = () => (
  <svg viewBox="0 0 120 160" aria-hidden="true">
    <circle cx="60" cy="62" r="28" />
    <path d="M8 160c0-34 23-58 52-58s52 24 52 58z" />
  </svg>
)

function Karta({ a, katta }: { a: Azo; katta?: boolean }) {
  return (
    <article className={katta ? 'yk-k is-katta' : 'yk-k'}>
      <div className="yk-s">{a.surat ? <img src={a.surat} alt={a.ism} width={360} height={480} loading="lazy" /> : <Soya />}</div>
      <div className="yk-m">
        <p className="yk-n">{a.nom}</p>
        <h3>{a.ism}</h3>
        {a.izoh && a.izoh.split('\n').map((x) => <p key={x}>{x}</p>)}
        {katta && a.sana && <p>Saylangan sana: {a.sana}</p>}
        {!!a.tarmoq.length && (
          <p className="yk-t">
            {a.tarmoq.map((x) => (
              <a key={x.t} href={x.href} target="_blank" rel="noopener noreferrer nofollow">
                {x.t}
              </a>
            ))}
          </p>
        )}
      </div>
    </article>
  )
}

/** OTT boshlang‘ich tashkiloti yoshlar kengashi: yetakchi, yo‘nalish va fakultet koordinatorlari. Faqat tasdiqlanganlar chiqadi, bo‘sh o‘rin ko‘rsatilmaydi */
export function YoshlarKengashi({ o, t, crumbs, yangiliklar, asos }: { o: Otm; t: Tarkib; crumbs: ReactNode; yangiliklar: NewsCard[]; asos: string }) {
  const L = o.leader!
  // yetakchi haqidagi ma’lumot faqat Kengash kiritgan yozuvdan: guvohnoma arizasi uni o‘zgartirmaydi
  const yetakchi: Azo = {
    id: 0,
    ism: L.name,
    nom: `${o.otm} yoshlar yetakchisi`,
    izoh: [L.role, L.spec].filter(Boolean).join('\n'),
    surat: L.img,
    sana: L.elected,
    tarmoq: ([['Telegram', L.telegram], ['Instagram', L.instagram], ['Facebook', L.facebook]] as const).flatMap(([t, href]) => (href ? [{ t, href }] : [])),
  }
  return (
    <div className="bt yk">
      <header className="pg-head">
        <div className="wrap">
          {crumbs}
          <h1 className="h2 pg-title">Boshlang‘ich tashkilot yoshlar kengashi</h1>
        </div>
      </header>
      <section className="sec yk-sec">
        <div className="wrap">
          <Karta katta a={yetakchi} />
        </div>
      </section>
      {t.yonalishlar.length > 0 && (
        <section className="sec yk-sec">
          <div className="wrap">
            <h2 className="h2">{ottTuri(o.otm)} yoshlar kengashi yo‘nalish koordinatorlari</h2>
            <div className="yk-g">
              {t.yonalishlar.map((a) => (
                <Karta key={a.id} a={a} />
              ))}
            </div>
          </div>
        </section>
      )}
      {t.fakultetlar.length > 0 && (
        <section className="sec yk-sec">
          <div className="wrap">
            <h2 className="h2">Fakultet yoshlar kengashi yo‘nalish koordinatorlari</h2>
            {t.fakultetlar.map((f, i) => (
              <details key={f.nom} className="yk-f" open={i === 0}>
                <summary>
                  <h3>{f.nom}</h3>
                  <span>{f.azolar.length} nafar</span>
                </summary>
                <div className="yk-g">
                  {f.azolar.map((a) => (
                    <Karta key={a.id} a={a} />
                  ))}
                </div>
              </details>
            ))}
          </div>
        </section>
      )}
      {yangiliklar.length > 0 && (
        <section className="sec yk-sec">
          <div className="wrap">
            <h2 className="h2">Tashkilot materiallari</h2>
            <ul className="ar-rel-grid yk-mat">
              {yangiliklar.map((n) => (
                <li key={n.id}>
                  <Link href={`${asos}/${n.slug}`}>
                    <Rasm src={n.image} eni={n.eni} alt="" nisbat={n.nisbat} sizes="(max-width: 760px) 92vw, 380px" className="ar-rel-img" />
                    <span className="ar-rel-meta">
                      <span className={`chip ${CATEGORY_TONE[n.category]}`}>{n.categoryLabel}</span>
                      <time dateTime={n.dateISO}>{n.date}</time>
                    </span>
                    <b>{n.title}</b>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  )
}
