/** “Aʼzo böliş” sahifasining qismlari: şartlar va tartib (serverda çiziladi) */
import Image from 'next/image'
import Link from 'next/link'

import type { getAzolik } from '@/lib/cms/sahifalar'
import { DARAJALAR } from '@/lib/guvohnoma/daraja'

type AZ = Awaited<ReturnType<typeof getAzolik>>

const USTAV = (L: (h: string) => string, band: string) => L(`/hujjatlar/normativ/ustav#band-${band}`)

/** Kim aʼzo bölişi mumkin — uç şart */
export function Conditions({ L, CONDITIONS }: { L: (h: string) => string; CONDITIONS: AZ['CONDITIONS'] }) {
  return (
    <ul className="az-cond">
      {CONDITIONS.map((c) => (
        <li key={c.k}>
          <b>{c.k}</b>
          <p>{c.d}</p>
          <Link href={USTAV(L, c.band)} className="az-band">
            {c.band}-band
          </Link>
        </li>
      ))}
    </ul>
  )
}

/** Qabul qiliş tartibi — uç bosqiç */
export function Steps({ L, STEPS }: { L: (h: string) => string; STEPS: AZ['STEPS'] }) {
  return (
    <ol className="az-steps">
      {STEPS.map((s, i) => (
        <li key={s.t}>
          <span className="az-step-n">{i + 1}</span>
          <div>
            <h3>{s.t}</h3>
            <p>{s.d}</p>
            {s.band && (
              <Link href={USTAV(L, s.band)} className="az-band">
                {s.band}-band
              </Link>
            )}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** A’zolikning to‘rt bosqichi: guvohnoma namunasi va berilish sharti */
export function Bosqichlar() {
  return (
    <ol className="az-bosq">
      {DARAJALAR.map((d, i) => (
        <li key={d.v}>
          <Image data-ru-src={`/img/guvohnoma/ru/${d.v}.webp`} src={`/img/guvohnoma/${d.v}.webp`} alt={`“${d.t}” bosqichi guvohnomasi namunasi`} width={1000} height={631} sizes="(max-width: 760px) 92vw, 560px" />
          <h3>
            {i + 1}-bosqich: {d.t}
          </h3>
          <p>{d.d}</p>
        </li>
      ))}
    </ol>
  )
}
