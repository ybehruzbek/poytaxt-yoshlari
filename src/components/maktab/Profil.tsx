import Link from 'next/link'
import { Fragment, type ReactNode } from 'react'

import { holatMatni, type Shaxs, SOHA, TUR } from './data'
import { Portret } from './Portret'
import { Tarmoqlar } from './Tarmoqlar'

type P = { x: Shaxs; crumbs: ReactNode; list: string; prev?: Shaxs; next?: Shaxs }

/** Bitta kishining sahifasi: portret va qisqa ma'lumot, faoliyat yo'li, natijalari, ilmiy darajasi, mukofotlari */
export function Profil({ x, crumbs, list, prev, next }: P) {
  return (
    <div className="bt ld ym">
      <header className="pg-head">
        <div className="wrap">{crumbs}</div>
      </header>
      <section className="sec ld-sec">
        <div className="wrap">
          <article className="ym-hero">
            <Portret soha={x.soha} ayol={x.ayol} img={x.img} name={x.name} katta />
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
                    ['Ilmiy darajasi', x.daraja],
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
              <Tarmoqlar name={x.name} t={x.tarmoq} />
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
                      {q.birga && (
                        <ul className="ym-birga">
                          {q.birga.map((b) => (
                            <li key={b.t}>
                              {b.t}
                              {b.yil && <i>{b.yil}</i>}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <div className="ym-side">
              <Quti nom="Faoliyatidagi asosiy natijalar" bandlar={x.natija} />
              <Quti
                nom="Ilmiy daraja va unvonlari"
                bandlar={x.ilmiy.map((q) => (
                  <Fragment key={q.t}>
                    <b>{q.t}</b>
                    {q.yil && ` (${q.yil}-yil)`}.{q.d && <span className="ym-mavzu">{q.d}</span>}
                  </Fragment>
                ))}
              />
              <Quti nom="Mukofotlari" bandlar={x.mukofot} />
              <Quti nom="Ilmiy va jamoatchilik faoliyati" bandlar={x.jamoat} />
            </div>
          </div>
          <p className="ym-sana ym-holat">
            Ma’lumotlar {holatMatni(x.holat)} holatiga ko‘ra keltirilgan.
          </p>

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

/** Yon bo'lim; bandi bo'lmasa chiqmaydi */
function Quti({ nom, bandlar }: { nom: string; bandlar: ReactNode[] }) {
  if (!bandlar.length) return null
  return (
    <section className="ld-box">
      <h2>{nom}</h2>
      <ul className="ld-list">
        {bandlar.map((b, i) => (
          <li key={i}>{b}</li>
        ))}
      </ul>
    </section>
  )
}
