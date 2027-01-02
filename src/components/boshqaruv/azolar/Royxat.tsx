import Link from 'next/link'

import { odamSonlari } from '@/lib/boshqaruv/odamlar'
import { HOLAT, type Holat } from '@/lib/guvohnoma/daraja'

import { Icon, type IconName } from '../Icon'

/** Odamlar ro‘yxatlarining umumiy qismi: tepadagi bo‘limlar, jadval, sahifalash. Har bir ro‘yxat faqat o‘z ustunlarini beradi */
const son = (n: number) => n.toLocaleString('ru-RU')
type Bolim = 'azolar' | 'volontyorlar' | 'yetakchilar' | 'koordinatorlar'
export async function OdamlarBolimi({ ochiq }: { ochiq: Bolim }) {
  const s = await odamSonlari()
  const l: { k: Bolim; t: string; n: number; d: string; i: IconName }[] = [
    { k: 'azolar', t: 'A’zolar', n: s.azo, d: 'Amaldagi guvohnoma', i: 'users' },
    { k: 'volontyorlar', t: 'Volontyorlar', n: s.volontyor, d: 'Amaldagi guvohnoma', i: 'heart' },
    { k: 'yetakchilar', t: 'Yoshlar yetakchilari', n: s.yetakchi, d: 'Amaldagi guvohnoma', i: 'flag' },
    { k: 'koordinatorlar', t: 'Koordinatorlar', n: s.yonalish + s.fakultet + s.fakyonalish + s.hududiy, d: `Universitet ${s.yonalish}, fakultet ${s.fakultet + s.fakyonalish}`, i: 'star' },
  ]
  return (
    <nav className="odam" aria-label="Ro‘yxatlar">
      {l.map((x) => (
        <Link key={x.k} href={`/boshqaruv/${x.k}`} aria-current={x.k === ochiq ? 'page' : undefined}>
          <Icon name={x.i} size={22} />
          <span><strong>{x.t}</strong><small>{x.d}</small></span>
          <b>{son(x.n)}</b>
        </Link>
      ))}
    </nav>
  )
}

export type Katak = { t: string; v: React.ReactNode; izoh?: React.ReactNode; nb?: boolean }
export type OdamQatori = { id: number; ism: string; surat: string | null; href: string; l: Katak[]; holat: Holat | null }
export function OdamJadvali({ nom, l, ustunlar }: { nom: string; l: OdamQatori[]; /** kataklar eni, grid-template-columns */ ustunlar: string }) {
  if (!l.length) return null
  const holatli = l.some((x) => x.holat)
  return (
    <div className="table dtable azolar odam-j" role="table" aria-label={nom} style={{ '--ustun': `minmax(200px, 1.5fr) ${ustunlar}${holatli ? ' 112px' : ''}` } as React.CSSProperties}>
      <div className="drow thead" role="row">{['Familiya, ism', ...l[0].l.map((k) => k.t), ...(holatli ? ['Holati'] : [])].map((u) => <span key={u} role="columnheader">{u}</span>)}</div>
      {l.map((m) => (
        <Link key={m.id} href={m.href} className="drow" role="row" prefetch={false}>
          <b role="cell" className="azolar__kim">
            {/* eslint-disable-next-line @next/next/no-img-element -- maxfiy fayl, faqat xodim sessiyasi bilan ochiladi */}
            {m.surat ? <img src={m.surat} alt="" width={36} height={48} loading="lazy" /> : <span className="azolar__harf" aria-hidden="true">{m.ism.trim()[0]?.toUpperCase()}</span>}
            <span>{m.ism}</span>
          </b>
          {m.l.map((k) => <span key={k.t} role="cell" className={k.nb ? 'dcell is-nb' : 'dcell'} data-t={k.t}>{k.v}{k.izoh && <small>{k.izoh}</small>}</span>)}
          {holatli && <span role="cell" className="dcell" data-t="Holati">{m.holat && <span className={`pill t-${m.holat === 'haqiqiy' ? 'green' : 'pink'}`}>{HOLAT[m.holat].t}</span>}</span>}
        </Link>
      ))}
    </div>
  )
}

export function Sahifalash({ sahifa, sahifalar, href }: { sahifa: number; sahifalar: number; href: (n: number) => string }) {
  if (sahifalar < 2) return null
  return (
    <div className="pager">
      <span>{sahifa} / {sahifalar} sahifa</span>
      <nav className="pages">
        {[sahifa - 1, sahifa + 1].map((n, i) => n >= 1 && n <= sahifalar ? (
          <Link key={i} href={href(n)} aria-label={i ? 'Keyingi sahifa' : 'Oldingi sahifa'}><Icon name="chev" size={16} className={i ? undefined : 'flip'} /></Link>
        ) : <span key={i} className="is-off"><Icon name="chev" size={16} className={i ? undefined : 'flip'} /></span>)}
      </nav>
    </div>
  )
}
/** Qisqa ma’lumot bitta qatorda: ro‘yxatning o‘zi birinchi ekranda ko‘rinsin */
export const Sonlar = ({ l }: { l: { n: number; t: string; s?: string; href?: string }[] }) => (
  <ul className="odam-son">{l.map((x) => { const ich = <><b>{son(x.n)}</b> {x.t}{x.s && <small>{x.s}</small>}</>; return <li key={x.t}>{x.href ? <Link href={x.href}>{ich}</Link> : ich}</li> })}</ul>
)
/** Manzildagi saralashni saqlab, bir qismini almashtiradi */
export const manzil = (asos: string, sp: Record<string, string | undefined>, patch: Record<string, string | undefined>) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) q.set(k, v)
  return q.size ? `${asos}?${q}` : asos
}
