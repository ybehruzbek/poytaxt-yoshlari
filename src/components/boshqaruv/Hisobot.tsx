import Link from 'next/link'

import { oyNomi } from '@/lib/boshqaruv/vaqt'
import type { Hisobot } from '@/lib/hisobot'
import { chegara, type Kun, son } from '@/lib/hisobot-turi'

import { Icon, type IconName } from './Icon'

export const kunNomi = (s: string) => `${Number(s.slice(8))}-${oyNomi(Number(s.slice(5, 7)) - 1)}`
export const kartaHref = (ott: string) => `/boshqaruv/tashkilotlar/karta?ott=${encodeURIComponent(ott)}`

/** Kunlik ustunli grafik. Kun ustiga bosilsa yoki sichqoncha borsa, aniq soni ko‘rinadi */
export function KunGrafik({ l, birlik }: { l: Kun[]; birlik: string }) {
  const max = chegara(Math.max(0, ...l.map((x) => x.n)))
  const qadam = l.length > 45 ? 30 : l.length > 14 ? 10 : l.length > 7 ? 4 : 2
  const cols = { gridTemplateColumns: `repeat(${l.length}, minmax(0, 1fr))` }
  // oxirgi ustun (bugun) yorlig‘i doim ko‘rinadi
  const yorliq = (i: number) => (l.length - 1 - i) % qadam === 0
  return (
    <div className="st-chart hs-chart">
      <div className="st-y" aria-hidden="true">
        <span>{son(max)}</span>
        <span>{son(max / 2)}</span>
        <span>0</span>
      </div>
      <div className="st-plot">
        <div className="st-bars" style={cols}>
          {l.map((x) => (
            <div key={x.kun} className="st-col" tabIndex={0} role="img" aria-label={`${kunNomi(x.kun)}: ${x.n} ${birlik}`}>
              {x.n > 0 && (
                <i style={{ height: `${(x.n / max) * 100}%` }}>{l.length <= 14 && <small aria-hidden="true">{son(x.n)}</small>}</i>
              )}
              <span className="st-tip" aria-hidden="true">
                <strong>{kunNomi(x.kun)}</strong>
                {son(x.n)} {birlik}
              </span>
            </div>
          ))}
        </div>
        <div className="st-x" style={cols} aria-hidden="true">
          {l.map((x, i) => (
            <span key={x.kun}>{yorliq(i) ? kunNomi(x.kun) : ''}</span>
          ))}
        </div>
      </div>
    </div>
  )
}

export function Son({ ic, rang, n, dan, t, izoh, href }: { ic: IconName; rang: 'green' | 'yellow' | 'blue' | 'orange'; n: number; dan?: number; t: string; izoh?: string; href?: string }) {
  const ichi = (
    <>
      <span className={`stat__ic ic-${rang}`}>
        <Icon name={ic} size={24} />
      </span>
      <div>
        <b>
          {son(n)}
          {dan !== undefined && <em className="hs-dan">{`\u00a0/\u00a0${son(dan)}`}</em>}
        </b>
        <span>{t}</span>
        {izoh && <small>{izoh}</small>}
      </div>
    </>
  )
  return href ? (
    <Link className="stat" href={href} prefetch={false}>
      {ichi}
    </Link>
  ) : (
    <div className="stat">{ichi}</div>
  )
}

const HISOBOT = '/boshqaruv/hisobot'
/** Dashboard tepasidagi blok: kimda qancha a’zo bor va kengashlar qanday to‘lyapti */
export function HisobotBlok({ h }: { h: Hisobot }) {
  const { jami } = h
  const top = [...h.l].sort((a, b) => b.azo - a.azo || a.ott.localeCompare(b.ott, 'uz')).filter((x) => x.azo > 0).slice(0, 8)
  const eng = Math.max(1, top[0]?.azo ?? 0)
  const davrda = h.azoKun.reduce((s, x) => s + x.n, 0)
  return (
    <section className="hs-blok" aria-label="A’zolar va yoshlar kengashlari">
      <div className="stats hs-son">
        <Son ic="users" rang="green" n={jami.azo} t="Guvohnomali a’zolar" izoh={`bugun qo‘shildi: ${son(jami.bugun)}`} href="/boshqaruv/azolar" />
        <Son ic="flag" rang="yellow" n={jami.yetakchi} dan={jami.ott} t="Guvohnomali yoshlar yetakchilari" izoh={`kabineti ochilgan: ${son(jami.kabinet)}`} href="/boshqaruv/yetakchilar" />
        <Son ic="shield" rang="blue" n={jami.kengash} t="Yoshlar kengashlari tarkibi" izoh={`koordinatorlar: ${son(jami.kengash - jami.yetakchi)}`} href={HISOBOT} />
        <Son ic="folder" rang="orange" n={jami.fakultetlar} t="Koordinatori bor fakultetlar" izoh={`bosh koordinatorlar: ${son(jami.fakultet)}`} href={HISOBOT} />
      </div>
      <div className="st-grid">
        <section className="card">
          <div className="card__head">
            <h2>A’zosi eng ko‘p OTTlar</h2>
            <Link className="more" href={HISOBOT} prefetch={false}>
              To‘liq hisobot
              <Icon name="chev" size={16} />
            </Link>
          </div>
          {top.length ? (
            <ol className="st-list hs-top">
              {top.map((x) => (
                <li key={x.ott}>
                  <span className="st-bar" style={{ width: `${(x.azo / eng) * 100}%` }} />
                  <Link className="st-name" href={kartaHref(x.ott)} title={x.ott} prefetch={false}>
                    {x.ott}
                  </Link>
                  <b>{son(x.azo)}</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty">Hali guvohnomali a’zo yo‘q</p>
          )}
        </section>
        <section className="card">
          <div className="card__head">
            <h2>Yangi a’zolar</h2>
            <span className="st-unit">{`oxirgi ${h.davr}\u00a0kunda ${son(davrda)}\u00a0nafar`}</span>
          </div>
          <KunGrafik l={h.azoKun} birlik="nafar" />
        </section>
      </div>
    </section>
  )
}
