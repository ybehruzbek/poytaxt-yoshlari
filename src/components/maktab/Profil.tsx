import Link from 'next/link'
import type { ReactNode } from 'react'

import { holatMatni, type Shaxs, SOHA, TUR } from './data'
import { Portret } from './Portret'

type P = { x: Shaxs; crumbs: ReactNode; list: string; prev?: Shaxs; next?: Shaxs }

/** Bitta kishining sahifasi: portret va qisqa ma'lumot, faoliyat yo'li, yetakchilik davri natijalari, maslahati */
export function Profil({ x, crumbs, list, prev, next }: P) {
  return (
    <div className="bt ld ym">
      <header className="pg-head">
        <div className="wrap">{crumbs}</div>
      </header>
      <section className="sec ld-sec">
        <div className="wrap">
          <article className="ym-hero">
            <Portret soha={x.soha} ayol={x.ayol} img={x.img} name={x.name} />
            <div>
              <span className="ld-otm">{SOHA[x.soha]}</span>
              <h1 className="ld-name">{x.name}</h1>
              <p className="ym-now">{x.hozir}</p>
              {x.hozirIzoh && <p className="ym-sana">{x.hozirIzoh}</p>}
              <dl className="ym-facts">
                {(
                  [
                    ['Tug‘ilgan yili va joyi', x.tugilgan],
                    ['Ma’lumoti', x.malumot],
                    [x.malumot ? 'Ilmiy darajasi' : 'Ma’lumoti va ilmiy darajasi', x.daraja],
                    x.bosh
                      ? ['Yoshlar tashkilotidagi faoliyati', `${x.davr}`]
                      : ['Yetakchilik davri', `${x.davr}, ${x.otm}`],
                    ['Toshkent shahar Kengashi raisi', x.rais],
                  ] as const
                ).map(
                  ([t, v]) =>
                    v && (
                      <div key={t}>
                        <dt>{t}</dt>
                        <dd>{v}</dd>
                      </div>
                    ),
                )}
              </dl>
            </div>
          </article>

          <div className="ym-cols">
            <section aria-labelledby="ym-yol">
              <h2 id="ym-yol" className="ym-h">
                Faoliyat yo‘li
              </h2>
              <ol className="ym-yol">
                {x.yol.map((q) => (
                  <li key={q.yil + q.t} className={`ym-q ym-q-${q.tur}`}>
                    <span className="ym-yil">{q.yil}</span>
                    <div>
                      <small>{TUR[q.tur]}</small>
                      <b>{q.t}</b>
                      {q.d && <span>{q.d}</span>}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <div className="ym-side">
              <section className="ld-box">
                <h2>
                  {x.bosh
                    ? 'Yoshlar tashkilotidagi natijalari'
                    : 'Yetakchilik davridagi natijalari'}
                </h2>
                {x.natija.length ? (
                  <ul className="ld-list">
                    {x.natija.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="empty">{KUTILMOQDA}</p>
                )}
              </section>
              {x.qoshimcha && (
                <section className="ld-box">
                  <h2>Mukofotlari, ilmiy va jamoatchilik faoliyati</h2>
                  <ul className="ld-list">
                    {x.qoshimcha.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                </section>
              )}
              <figure className="ym-soz">
                <figcaption>Yoshlarga maslahati</figcaption>
                <blockquote>{x.maslahat ? `“${x.maslahat}”` : KUTILMOQDA}</blockquote>
              </figure>
              <p className="ym-sana">
                Ma’lumotlar {holatMatni(x.holat)} holatiga ko‘ra keltirilgan.
              </p>
            </div>
          </div>

          <nav className="ld-nav" aria-label="Boshqa profillar">
            {prev ? (
              <Link href={`${list}/${prev.slug}`} className="ld-step">
                <span aria-hidden="true">←</span>
                <span>
                  <small>Oldingi</small>
                  {prev.name}
                </span>
              </Link>
            ) : (
              <span />
            )}
            <Link href={list} className="ld-back">
              Barcha profillar
            </Link>
            {next ? (
              <Link href={`${list}/${next.slug}`} className="ld-step ld-step--next">
                <span>
                  <small>Keyingi</small>
                  {next.name}
                </span>
                <span aria-hidden="true">→</span>
              </Link>
            ) : (
              <span />
            )}
          </nav>
        </div>
      </section>
    </div>
  )
}

const KUTILMOQDA = 'Ma’lumot kiritilmoqda'
