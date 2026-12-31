import Link from 'next/link'

import { Icon } from './Icon'

/** Ro‘yxat ostidagi sahifalar: 1 … joriy±1 … oxirgi. `href` — shu sahifaning manzili */
export function Varaqlar({ sahifa, sahifalar, jami, birdan, href }: { sahifa: number; sahifalar: number; jami: number; birdan: number; href: (n: number) => string }) {
  if (sahifalar < 2) return null
  const l: (number | null)[] = []
  for (let i = 1; i <= sahifalar; i++) {
    if (i === 1 || i === sahifalar || Math.abs(i - sahifa) <= 1) l.push(i)
    else if (l[l.length - 1] !== null) l.push(null)
  }
  const yon = (n: number, nom: string, orqa: boolean) =>
    n >= 1 && n <= sahifalar ? (
      <Link href={href(n)} aria-label={nom}><Icon name="chev" size={16} className={orqa ? 'flip' : undefined} /></Link>
    ) : (
      <span className="is-off"><Icon name="chev" size={16} className={orqa ? 'flip' : undefined} /></span>
    )
  return (
    <div className="pager">
      <span>{(sahifa - 1) * birdan + 1}–{Math.min(sahifa * birdan, jami)} / {jami}</span>
      <nav className="pages" aria-label="Sahifalar">
        {yon(sahifa - 1, 'Oldingi sahifa', true)}
        {l.map((n, i) => (n === null ? <span key={`g${i}`} className="gap">…</span> : <Link key={n} href={href(n)} className={n === sahifa ? 'is-act' : undefined} aria-current={n === sahifa ? 'page' : undefined}>{n}</Link>))}
        {yon(sahifa + 1, 'Keyingi sahifa', false)}
      </nav>
    </div>
  )
}
