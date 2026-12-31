import Link from 'next/link'

export type Yuz = { id: string; surat: string | null; harf: string }

/** Papka shaklidagi karta: turi, soni va kimlar kutayotgani. `asosiy` — eng shoshilinchi, ko‘k fonda */
export function Papka({ href, n, t, izoh, asosiy, yuzlar = [] }: { href: string; n: number; t: string; izoh?: string; asosiy?: boolean; yuzlar?: Yuz[] }) {
  return (
    <Link href={href} className={asosiy ? 'papka is-asosiy' : 'papka'} prefetch={false}>
      <span className="papka__ich">
        <span className="papka__yuz" aria-hidden="true">
          {yuzlar.slice(0, 3).map((y) => (y.surat ? <img key={y.id} src={y.surat} alt="" width={40} height={40} loading="lazy" /> : <i key={y.id}>{y.harf}</i>))}
        </span>
        <b className="papka__n">{n}</b>
        <b>{t}</b>
        {izoh && <small>{izoh}</small>}
      </span>
    </Link>
  )
}

/** Oxirgi kunlardagi o‘sish: bezakli chiziq, aniq sonlar yonidagi matnda */
export function OsishChizigi({ l }: { l: number[] }) {
  const [w, h] = [260, 92]
  const m = Math.max(1, ...l)
  const p = l.map((v, i) => [(i * w) / Math.max(1, l.length - 1), h - 8 - (v / m) * (h - 22)] as const)
  if (p.length < 2) return null
  const yol = p.slice(1).reduce((d, [x, y], i) => {
    const [px, py] = p[i]
    const o = (px + x) / 2
    return `${d}C${o.toFixed(1)},${py.toFixed(1)} ${o.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`
  }, `M${p[0][0]},${p[0][1].toFixed(1)}`)
  const [ox, oy] = p[p.length - 1]
  return (
    <svg className="osish" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
      <defs>
        <linearGradient id="osish-f" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="currentColor" stopOpacity=".22" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${yol}L${w},${h}L0,${h}Z`} fill="url(#osish-f)" />
      <path d={yol} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      <circle cx={ox} cy={oy} r="5" fill="currentColor" />
    </svg>
  )
}
