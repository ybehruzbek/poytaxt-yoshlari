import Link from 'next/link'
import type { ReactNode } from 'react'

import { Belgi, type BelgiNomi } from './Belgi'

/** Ro‘yxat qatori: belgi, nom, izoh yoki qiymat */
export const Qator = ({ b, t, izoh, qiymat, href, rasm }: { b?: BelgiNomi; t: string; izoh?: string; qiymat?: string; href: string; rasm?: ReactNode }) => {
  const ich = (
    <>
      {rasm ?? (b && <Belgi n={b} />)}
      <span>
        <b>{t}</b>
        {izoh && <small>{izoh}</small>}
      </span>
      {qiymat && <em>{qiymat}</em>}
      <svg className="il-ong" viewBox="0 0 8 14" width="8" height="14" aria-hidden="true"><path d="M1 1l6 6-6 6" /></svg>
    </>
  )
  return <li>{href.startsWith('/') ? <Link href={href} prefetch={false}>{ich}</Link> : <a href={href}>{ich}</a>}</li>
}

const PASTKI: { h: string; t: string; b: BelgiNomi }[] = [
  { h: '/ilova', t: 'Asosiy', b: 'uy' },
  { h: '/faoliyat/tadbirlar', t: 'Tadbirlar', b: 'taqvim' },
  { h: '/ilova/murojaat', t: 'Murojaat', b: 'suhbat' },
  { h: '/kabinet', t: 'Kabinet', b: 'odam' },
]
export const Pastki = ({ L, joriy }: { L: (h: string) => string; joriy: string }) => (
  <nav className="il-past" aria-label="Bo‘limlar">
    {PASTKI.map((x) => (
      <Link key={x.h} href={L(x.h)} aria-current={x.h === joriy ? 'page' : undefined} prefetch={false}>
        <Belgi n={x.b} />
        {x.t}
      </Link>
    ))}
  </nav>
)
