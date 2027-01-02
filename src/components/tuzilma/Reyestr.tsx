'use client'

import Link from 'next/link'
import { useMemo, useState } from 'react'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { TUZILMA_TURI, turi, YONALISH, yonalish } from '@/lib/tuzilma/tur'

import { TuzilmaBelgisi } from './Belgi'

export type ReyestrQatori = { id: number; no: string; nom: string; joy: string; kind: string; direction: string; logo: boolean; azo: number }
const soz = (s: string) => toJoriyAlifbo(s).toLowerCase().replace(/[‘’“”]/g, '')

/** Ro‘yxatdan o‘tgan tuzilmalar: nomi, tashkiloti, turi va yo‘nalishi bo‘yicha qidiruv */
export function Reyestr({ l, asos, boshJoy = '' }: { l: ReyestrQatori[]; asos: string; /** manzildagi ?joy= */ boshJoy?: string }) {
  const [q, setQ] = useState('')
  const [joy, setJoy] = useState(boshJoy)
  const [kind, setKind] = useState('')
  const [dir, setDir] = useState('')
  const joylar = useMemo(() => [...new Set(l.map((x) => x.joy))].sort((a, b) => a.localeCompare(b, 'uz')), [l])
  const k = soz(q.trim())
  const r = l.filter((x) => (!k || soz(`${x.nom} ${x.joy} ${x.no}`).includes(k)) && (!joy || x.joy === joy) && (!kind || x.kind === kind) && (!dir || x.direction === dir))
  return (
    <>
      <div className="tz-filtr" role="search">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nomi yoki raqami" aria-label="Tuzilma nomi yoki raqami" />
        <select value={joy} onChange={(e) => setJoy(e.target.value)} aria-label="Tashkilot">
          <option value="">Barcha tashkilotlar</option>
          {joylar.map((x) => <option key={x}>{x}</option>)}
        </select>
        <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label="Turi">
          <option value="">Barcha turlar</option>
          {TUZILMA_TURI.filter((t) => l.some((x) => x.kind === t.v)).map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
        </select>
        <select value={dir} onChange={(e) => setDir(e.target.value)} aria-label="Yo‘nalishi">
          <option value="">Barcha yo‘nalishlar</option>
          {YONALISH.filter((t) => l.some((x) => x.direction === t.v)).map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
        </select>
      </div>
      {r.length ? (
        <ul className="tz-royxat">
          {r.map((x) => (
            <li key={x.id}>
              <Link className="tz-karta" href={`${asos}/${x.no.toLowerCase()}`}>
                <TuzilmaBelgisi id={x.id} logo={x.logo} direction={x.direction} />
                <b data-asl="">{x.nom}</b>
                <small>{x.joy}</small>
                <div>
                  <span className="tz-chip">{turi(x.kind).t}</span>
                  <span className="tz-chip">{yonalish(x.direction).t}</span>
                  <span className="tz-chip">{`${x.azo} a’zo`}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <p role="status">{l.length ? 'Bunday tuzilma topilmadi.' : 'Hali ro‘yxatdan o‘tgan tuzilma yo‘q.'}</p>
      )}
    </>
  )
}
