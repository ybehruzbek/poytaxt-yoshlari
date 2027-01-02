'use client'

import { useMemo, useState } from 'react'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { TOIFA, TUZILMA_TURI } from '@/lib/tuzilma/tur'

import { type KartaQatori, TuzilmaKartalari, YonalishIkoni } from './Kartalar'

const soz = (s: string) => toJoriyAlifbo(s).toLowerCase().replace(/[‘’“”]/g, '')
// localeCompare server va brauzerda har xil tartib beradi: sahifa qayta chizilib ketmasligi uchun oddiy solishtirish
const QADAM = 24
const GURUHDA = 3

/**
 * Ro‘yxatdan o‘tgan tuzilmalar. Tepada toifalar; ro‘yxat toifa yoki universitet kesimida guruhlanadi, har guruhda bir nechtasi ko‘rinadi.
 * Biror narsa tanlansa yoki qidirilsa, guruhsiz to‘liq ro‘yxat chiqadi.
 */
export function Reyestr({ l, asos, boshJoy = '', boshToifa = '' }: { l: KartaQatori[]; asos: string; /** manzildagi ?joy= */ boshJoy?: string; /** manzildagi ?toifa= */ boshToifa?: string }) {
  const [q, setQ] = useState('')
  const [joy, setJoy] = useState(boshJoy)
  const [toifa, setToifa] = useState(boshToifa)
  const [kind, setKind] = useState('')
  const [kesim, setKesim] = useState<'toifa' | 'joy'>('toifa')
  const [son, setSon] = useState(QADAM)
  const joylar = useMemo(() => [...new Set(l.map((x) => x.joy))].sort((a, b) => (soz(a) < soz(b) ? -1 : 1)), [l])
  const k = soz(q.trim())
  const mos = (x: KartaQatori, toifasiz = false) => (!k || soz(`${x.nom} ${x.joy} ${x.no}`).includes(k)) && (!joy || x.joy === joy) && (!kind || x.kind === kind) && (toifasiz || !toifa || x.toifa === toifa)
  const r = l.filter((x) => mos(x))
  const saralangan = !!(k || joy || kind || toifa)
  const tozala = () => (setQ(''), setJoy(''), setKind(''), setToifa(''), setSon(QADAM))
  const guruhlar = (kesim === 'toifa' ? TOIFA.map((t) => ({ v: t.v as string, t: t.t as string })) : joylar.map((t) => ({ v: t, t })))
    .map((g) => ({ ...g, l: l.filter((x) => (kesim === 'toifa' ? x.toifa : x.joy) === g.v) }))
    .filter((g) => g.l.length)
    .sort((a, b) => b.l.length - a.l.length)
  // bir-ikkitadan iborat guruhlar qatorni bo‘sh qoldiradi: ular oxirida bitta bo‘limga yig‘iladi
  const yirik = guruhlar.filter((g) => g.l.length >= GURUHDA)
  const mayda = guruhlar.filter((g) => g.l.length < GURUHDA).flatMap((g) => g.l)
  if (!l.length) return <p className="ts-bosh" role="status">Hali ro‘yxatdan o‘tgan tuzilma yo‘q.</p>
  return (
    <>
      <ul className="ts-toifa" aria-label="Toifalar">
        {TOIFA.map((t) => [t, l.filter((x) => x.toifa === t.v && mos(x, true)).length] as const).filter(([t]) => l.some((x) => x.toifa === t.v)).map(([t, n]) => (
          <li key={t.v}>
            <button type="button" aria-pressed={toifa === t.v} onClick={() => (setToifa(toifa === t.v ? '' : t.v), setSon(QADAM))}>
              <YonalishIkoni d={t.ikon} k={30} />
              <b>{t.t}</b>
              <span>{`${n} ta`}</span>
            </button>
          </li>
        ))}
      </ul>
      <div className="ts-filtr" role="search">
        <input type="search" value={q} onChange={(e) => (setQ(e.target.value), setSon(QADAM))} placeholder="Qidiruv: tuzilma nomi" aria-label="Tuzilma nomi yoki raqami" />
        <select value={joy} onChange={(e) => (setJoy(e.target.value), setSon(QADAM))} aria-label="Oliy ta’lim tashkiloti">
          <option value="">Barcha oliy ta’lim tashkilotlari</option>
          {joylar.map((x) => <option key={x} value={x}>{x}</option>)}
        </select>
        <select value={kind} onChange={(e) => (setKind(e.target.value), setSon(QADAM))} aria-label="Turi">
          <option value="">Barcha turlar</option>
          {TUZILMA_TURI.filter((t) => l.some((x) => x.kind === t.v)).map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}
        </select>
      </div>
      <div className="ts-nechta">
        <span role="status">{r.length ? `${r.length} ta tuzilma` : 'Bunday tuzilma topilmadi.'}</span>
        {saralangan ? <button type="button" onClick={tozala}>Saralashni bekor qilish</button> : (
          <div className="ts-kesim" role="group" aria-label="Ko‘rinishi">
            <button type="button" aria-pressed={kesim === 'toifa'} onClick={() => setKesim('toifa')}>Toifalar bo‘yicha</button>
            <button type="button" aria-pressed={kesim === 'joy'} onClick={() => setKesim('joy')}>Universitetlar bo‘yicha</button>
          </div>
        )}
      </div>
      {saralangan ? (
        <>
          <TuzilmaKartalari l={r.slice(0, son)} asos={asos} />
          {r.length > son && <p className="ts-yana"><button type="button" className="btn btn-outline" onClick={() => setSon(son + QADAM)}>{`Yana ko‘rsatish: ${r.length - son}`}</button></p>}
        </>
      ) : <>{yirik.map((g) => (
        <section key={g.v} className="ts-guruh">
          <div>
            <h2>{g.t}</h2>
            {g.l.length > GURUHDA ? <button type="button" onClick={() => (kesim === 'toifa' ? setToifa(g.v) : setJoy(g.v))}>{`Hammasi: ${g.l.length}`}</button> : <span>{`${g.l.length} ta`}</span>}
          </div>
          <TuzilmaKartalari l={g.l.slice(0, GURUHDA)} asos={asos} joysiz={kesim === 'joy'} />
        </section>
      ))}
      {mayda.length > 0 && (
        <section className="ts-guruh">
          {yirik.length > 0 && <div><h2>{kesim === 'toifa' ? 'Qolgan toifalar' : 'Qolgan universitetlar'}</h2><span>{`${mayda.length} ta`}</span></div>}
          <TuzilmaKartalari l={mayda.slice(0, son)} asos={asos} />
          {mayda.length > son && <p className="ts-yana"><button type="button" className="btn btn-outline" onClick={() => setSon(son + QADAM)}>{`Yana ko‘rsatish: ${mayda.length - son}`}</button></p>}
        </section>
      )}</>}
    </>
  )
}
