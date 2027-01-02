import Link from 'next/link'

import type { TuzilmaQator } from '@/lib/tuzilma/baza'
import { turi, yonalish } from '@/lib/tuzilma/tur'

import { TuzilmaBelgisi } from './Belgi'
import './tuzilma.css'

/** Tuzilmalar kartalari: universitet sahifasida va bitta tuzilma sahifasining pastida */
export const TuzilmaKartalari = ({ l, asos }: { l: TuzilmaQator[]; asos: string }) => (
  <ul className="tz-royxat">
    {l.map((x) => (
      <li key={x.id}>
        <Link className="tz-karta" href={`${asos}/${x.certNo.toLowerCase()}`}>
          <TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} />
          <b data-asl="">{x.toliq}</b>
          <small>{yonalish(x.direction).t}</small>
          <div><span className="tz-chip">{turi(x.kind).t}</span>{x.size > 0 && <span className="tz-chip">{`${x.size} a’zo`}</span>}</div>
        </Link>
      </li>
    ))}
  </ul>
)
