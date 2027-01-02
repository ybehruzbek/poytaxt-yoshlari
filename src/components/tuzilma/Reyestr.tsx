'use client'

import { useMemo, useState } from 'react'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { TOIFA } from '@/lib/tuzilma/tur'

import { type KartaQatori, TuzilmaKartalari, YonalishIkoni } from './Kartalar'

const soz = (s: string) => toJoriyAlifbo(s).toLowerCase().replace(/[‘’“”]/g, '')
const QADAM = 24

/**
 * Ro‘yxatdan o‘tgan tuzilmalar: chapda qidiruv, universitet va toifalar, o‘ngda ro‘yxat. Telefonda toifalar yonga suriladigan bitta qator
 * bo‘ladi, ro‘yxat birinchi ekrandan boshlanadi.
 */
export function Reyestr({ l, asos, boshJoy = '', boshToifa = '' }: { l: KartaQatori[]; asos: string; /** manzildagi ?joy= */ boshJoy?: string; /** manzildagi ?toifa= */ boshToifa?: string }) {
  const [q, setQ] = useState('')
  const [joy, setJoy] = useState(boshJoy)
  const [toifa, setToifa] = useState(boshToifa)
  const [son, setSon] = useState(QADAM)
  // localeCompare server va brauzerda har xil tartib beradi: sahifa qayta chizilib ketmasligi uchun oddiy solishtirish
  const joylar = useMemo(() => [...new Set(l.map((x) => x.joy))].sort((a, b) => (soz(a) < soz(b) ? -1 : 1)), [l])
  const k = soz(q.trim())
  const toifasiz = l.filter((x) => (!k || soz(`${x.nom} ${x.joy} ${x.no}`).includes(k)) && (!joy || x.joy === joy))
  const r = toifa ? toifasiz.filter((x) => x.toifa === toifa) : toifasiz
  const tanla = (v: string) => (setToifa(v), setSon(QADAM))
  if (!l.length) return <p className="ts-bosh" role="status">Hali ro‘yxatdan o‘tgan tuzilma yo‘q.</p>
  const toifalar = [{ v: '', t: 'Barcha toifalar', ikon: '' }, ...TOIFA.filter((t) => l.some((x) => x.toifa === t.v))]
  return (
    <div className="ts-kat">
      <div className="ts-kat__yon">
        <div className="ts-filtr" role="search">
          <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setSon(QADAM))} placeholder="Tuzilma nomi" aria-label="Tuzilma nomi, universiteti yoki raqami" />
          <select value={joy} onChange={(e) => (setJoy(e.target.value), setSon(QADAM))} aria-label="Oliy ta’lim tashkiloti">
            <option value="">Barcha universitetlar</option>
            {joylar.map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </div>
        <ul className="ts-toifa" aria-label="Toifalar">
          {toifalar.map((t) => {
            const n = t.v ? toifasiz.filter((x) => x.toifa === t.v).length : toifasiz.length
            return (
              <li key={t.v}>
                <button type="button" aria-pressed={toifa === t.v} onClick={() => tanla(t.v)}>
                  {t.ikon ? <YonalishIkoni d={t.ikon} k={22} /> : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" /></svg>}
                  <span>{t.t}</span>
                  <em>{n}</em>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
      <div className="ts-kat__l">
        <div className="ts-nechta">
          <h2>{toifa ? TOIFA.find((t) => t.v === toifa)?.t : 'Barcha tuzilmalar'}</h2>
          <span role="status">{r.length ? `${r.length} ta` : 'Topilmadi'}</span>
          {(k || joy || toifa) && <button type="button" onClick={() => (setQ(''), setJoy(''), tanla(''))}>Hammasini ko‘rsatish</button>}
        </div>
        {r.length > 0 ? <TuzilmaKartalari l={r.slice(0, son)} asos={asos} /> : <p className="ts-bosh">Tanlangan shartlarga mos tuzilma topilmadi. Boshqa toifa yoki universitetni tanlang.</p>}
        {r.length > son && <p className="ts-yana"><button type="button" className="btn btn-outline" onClick={() => setSon(son + QADAM)}>{`Yana ko‘rsatish: ${r.length - son}`}</button></p>}
      </div>
    </div>
  )
}
