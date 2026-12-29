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
const RANG = ['sariq', 'yashil', 'archa', 'olov', 'kok', 'pushti', 'kulrang']
const rang = (nom: string) => RANG[(YONALISHLAR as readonly string[]).findIndex((y) => nom.startsWith(y))] ?? 'oddiy'

/** Bitta uzun so‘z tor kartaga sig‘maydi: bunday ro‘yxat kengroq kartalarda chiqadi */
const qator = (l: Azo[]) => (l.some((a) => a.ism.split(' ').slice(0, 2).some((x) => x.length > 14)) ? 'yk-g is-keng' : 'yk-g')

function Karta({ a }: { a: Azo }) {
  const [familiya, ism, ...ota] = a.ism.split(' ').filter(Boolean)
  return (
    <li className="yk-k" title={[a.ism, ...a.izoh.split('\n')].filter(Boolean).join(', ')}>
      <div className="yk-s" data-rang={rang(a.nom)}>
        {a.surat ? <img src={a.surat} alt={a.ism} width={480} height={640} loading="lazy" /> : <Soya />}
      </div>
      <div>
        <h3 className={Math.max(familiya.length, ism?.length ?? 0) > 12 ? 'is-uzun' : undefined}>
          {familiya} <span>{ism}</span> {ota.length > 0 && <span className="is-ota">{ota.join(' ')}</span>}
        </h3>
        <p>{a.nom.replace(/ koordinatori$/, '')}</p>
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
      <header className={yon ? 'yk-bosh' : 'yk-bosh is-yolgiz'}>
        <div className="wrap">
          {crumbs}
          <div className="yk-y">
            <div className="yk-ym">
              <h1>Boshlang‘ich tashkilot yoshlar kengashi</h1>
              <p className="yk-lav">Yoshlar yetakchisi</p>
              <h2>
                {familiya} <span>{ism.join(' ')}</span>
              </h2>
              <p className="yk-ott">{o.otm}</p>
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
            <img className={L.img.includes('yetakchi-kabinet-') ? 'yk-ys is-ramka' : 'yk-ys'} src={L.img} alt={L.name} width={520} height={693} />
          </div>
        </div>
      </header>
      {yon > 0 && (
        <section className="yk-yon">
          <div className="wrap">
            <div className="yk-panel">
              <h2>{ottTuri(o.otm)} yoshlar kengashi yo‘nalish koordinatorlari</h2>
              <ul className={qator(t.yonalishlar)}>
                {t.yonalishlar.map((a) => (
                  <Karta key={a.id} a={a} />
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}
      {fak > 0 && (
        <section className="sec yk-sec">
          <div className="wrap">
            <h2 className="h2">Fakultet yoshlar kengashi yo‘nalish koordinatorlari</h2>
            <div className={fak === 1 ? 'yk-fk is-bitta' : 'yk-fk'}>
              {t.fakultetlar.map((f, i) => (
                // fakultet ko‘p bo‘lsa, birinchi to‘rttasi ochiq turadi, qolgani bosilganda ochiladi
                <details key={f.nom} className="yk-f" open={fak <= 6 || i < 4}>
                  <summary>
                    <h3>{f.nom}</h3>
                    <span>{f.azolar.length} nafar</span>
                  </summary>
                  <ul className={qator(f.azolar)}>
                    {f.azolar.map((a) => (
                      <Karta key={a.id} a={a} />
                    ))}
                  </ul>
                </details>
              ))}
            </div>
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
