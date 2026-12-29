/* eslint-disable @next/next/no-img-element -- suratlar o‘z yo‘limizdan kichraytirilgan holda keladi (/api/kengash) */
import Link from 'next/link'
import type { ReactNode } from 'react'

import { Rasm } from '@/components/yangiliklar/Rasm'
import { CATEGORY_TONE, type NewsCard } from '@/lib/news'

import { ottTuri, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'
import type { Azo, YoshlarKengashi as Tarkib } from '@/lib/guvohnoma/kengash'

import type { Otm } from './data'

const Soya = () => (
  <svg viewBox="0 0 120 160" aria-hidden="true">
    <circle cx="60" cy="62" r="28" />
    <path d="M8 160c0-34 23-58 52-58s52 24 52 58z" />
  </svg>
)

/** Har bir yo‘nalishning o‘z rangi bor: universitet va fakultet koordinatorlari bir qarashda bog‘lanadi */
const RANG = ['sariq', 'yashil', 'archa', 'olov', 'kok', 'pushti', 'toq']
const rang = (nom: string) => {
  if (/^bosh /i.test(nom)) return 'jigar'
  const i = (YONALISHLAR as readonly string[]).findIndex((y) => nom.startsWith(y))
  return i < 0 ? 'oddiy' : RANG[i]
}

const Surat = ({ a, w = 360 }: { a: Azo; w?: number }) => (a.surat ? <img src={a.surat} alt="" width={w} height={Math.round((w * 4) / 3)} loading="lazy" /> : <Soya />)

function Karta({ a }: { a: Azo }) {
  // familiyasi alohida qatorda: kartalar bo‘yi va yozuvlar bir chiziqda turadi
  const [familiya, ...ism] = a.ism.split(' ')
  return (
    <li className="yk-k">
      <div className="yk-s">
        <Surat a={a} />
      </div>
      <div className="yk-m">
        <p className="yk-n" data-rang={rang(a.nom)}>
          {a.nom.replace(/ koordinatori$/, '')}
        </p>
        <h3>
          {familiya} <span>{ism.join(' ')}</span>
        </h3>
        {a.izoh && (
          <p className="yk-i">
            {a.izoh.split('\n').map((x) => (
              <span key={x}>{x}</span>
            ))}
          </p>
        )}
      </div>
    </li>
  )
}

/** OTT boshlang‘ich tashkiloti yoshlar kengashi: yetakchi, yo‘nalish va fakultet koordinatorlari. Faqat tasdiqlanganlar chiqadi, bo‘sh o‘rin ko‘rsatilmaydi */
export function YoshlarKengashi({ o, t, crumbs, yangiliklar, asos }: { o: Otm; t: Tarkib; crumbs: ReactNode; yangiliklar: NewsCard[]; asos: string }) {
  // yetakchi haqidagi ma’lumot faqat Kengash kiritgan yozuvdan: guvohnoma arizasi uni o‘zgartirmaydi
  const L = o.leader!
  const [familiya, ...ism] = L.name.split(' ')
  const tarmoq = ([['Telegram', L.telegram], ['Instagram', L.instagram], ['Facebook', L.facebook]] as const).filter(([, href]) => href)
  const { length: yon } = t.yonalishlar
  const { length: fak } = t.fakultetlar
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
          <article className="yk-y">
            <div className="yk-ym">
              <p className="yk-ott">{o.otm}</p>
              <h2>
                {familiya} <span>{ism.join(' ')}</span>
              </h2>
              <p className="yk-lav">Yoshlar yetakchisi</p>
              <p className="yk-yi">
                {[L.role, L.spec, L.elected && `Saylangan sana: ${L.elected}`].filter(Boolean).map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </p>
              {tarmoq.length > 0 && (
                <p className="yk-t">
                  {tarmoq.map(([nom, href]) => (
                    <a key={nom} href={href} target="_blank" rel="noopener noreferrer nofollow">
                      {nom}
                    </a>
                  ))}
                </p>
              )}
            </div>
            <div className="yk-ys">
              <img src={L.img} alt={L.name} width={460} height={613} />
            </div>
          </article>
          {yon > 0 && (
            <div className="yk-daraxt">
              <h2 className="h2">{ottTuri(o.otm)} yoshlar kengashi yo‘nalish koordinatorlari</h2>
              <ul className="yk-g">
                {t.yonalishlar.map((a) => (
                  <Karta key={a.id} a={a} />
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>
      {fak > 0 && (
        <section className="sec yk-sec">
          <div className="wrap">
            <h2 className="h2 yk-orta">Fakultet yoshlar kengashi yo‘nalish koordinatorlari</h2>
            {t.fakultetlar.map((f, i) => (
              <details key={f.nom} className="yk-f" open={i === 0}>
                <summary>
                  <h3>{f.nom}</h3>
                  <span className="yk-qator" aria-hidden="true">
                    {f.azolar.slice(0, 4).map((a) => (
                      <span key={a.id}>
                        <Surat a={a} w={96} />
                      </span>
                    ))}
                  </span>
                  <span className="yk-son">{f.azolar.length} nafar</span>
                </summary>
                <ul className="yk-g is-fak">
                  {f.azolar.map((a) => (
                    <Karta key={a.id} a={a} />
                  ))}
                </ul>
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
