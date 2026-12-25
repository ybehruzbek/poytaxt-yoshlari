'use client'

import { useId, useMemo, useRef, useState } from 'react'

import { mosmi, qisqartma } from '@/lib/qidir'

export type Variant = { v: string; izoh?: string }

/** Ro‘yxatdan qidirib tanlash: nomning istalgan qismi, hudud yoki qisqartma (TDYU) bo‘yicha. Tanlov `name` maydonida yuboriladi. */
export function Qidiruv({ id, name, variantlar, boshqa, xato, onTanla }: { id: string; name: string; variantlar: Variant[]; boshqa?: string; xato?: boolean; onTanla?: (v: string) => void }) {
  const [matn, setMatn] = useState('')
  const [tanlangan, setTanlangan] = useState('')
  const [ochiq, setOchiq] = useState(false)
  const [faol, setFaol] = useState(0)
  const royxat = useRef<HTMLUListElement>(null)
  const lid = useId()
  const s = tanlangan ? '' : matn
  const topilgan = useMemo<{ v: string; t: string; izoh?: string }[]>(() => {
    const aniq = variantlar.filter((x) => qisqartma(s, x.v)).sort((x, y) => x.v.length - y.v.length) // qisqartma birinchi chiqadi: avval OTTning o‘zi, keyin filiallari
    const l = [...aniq, ...variantlar.filter((x) => !aniq.includes(x) && mosmi(s, x.v, x.izoh))].map((x) => ({ v: x.v, t: x.v, izoh: x.izoh }))
    return boshqa ? [...l, { v: 'boshqa', t: boshqa }] : l
  }, [s, variantlar, boshqa])

  const siljit = (n: number) => {
    setFaol(n)
    requestAnimationFrame(() => royxat.current?.children[n]?.scrollIntoView({ block: 'nearest' }))
  }
  const tanla = (o: { v: string; t: string }) => {
    setTanlangan(o.v)
    setMatn(o.t)
    setOchiq(false)
    onTanla?.(o.v)
  }

  return (
    <div className="az-q">
      <input type="hidden" name={name} value={tanlangan} />
      <input
        id={id}
        type="text"
        role="combobox"
        aria-expanded={ochiq}
        aria-controls={lid}
        aria-autocomplete="list"
        aria-activedescendant={ochiq && topilgan[faol] ? `${lid}-${faol}` : undefined}
        aria-invalid={xato ? true : undefined}
        autoComplete="off"
        placeholder="Nomi yoki qisqartmasini yozing"
        value={matn}
        onFocus={() => setOchiq(true)}
        onClick={() => setOchiq(true)}
        onBlur={() => setOchiq(false)}
        onChange={(e) => {
          setMatn(e.target.value)
          if (tanlangan) {
            setTanlangan('')
            onTanla?.('')
          }
          setFaol(0)
          setOchiq(true)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault()
            if (!ochiq) return setOchiq(true)
            siljit((faol + (e.key === 'ArrowDown' ? 1 : -1) + topilgan.length) % Math.max(1, topilgan.length))
          } else if (e.key === 'Enter' && ochiq) {
            e.preventDefault()
            if (topilgan[faol]) tanla(topilgan[faol])
          } else if (e.key === 'Escape') setOchiq(false)
        }}
      />
      {ochiq && (
        // bosilganda maydon fokusni yo‘qotmasin: aks holda ro‘yxat tanlovdan oldin yopiladi
        <ul id={lid} ref={royxat} role="listbox" aria-label="Topilganlar" onMouseDown={(e) => e.preventDefault()}>
          {topilgan.map((o, i) => (
            <li key={`${o.v}-${o.izoh ?? ''}`} id={`${lid}-${i}`} role="option" aria-selected={o.v === tanlangan} className={i === faol ? 'is-faol' : undefined} onClick={() => tanla(o)}>
              {o.t}
              {o.izoh && <small>{o.izoh}</small>}
            </li>
          ))}
          {!topilgan.length && (
            <li role="option" aria-selected={false} aria-disabled="true" className="is-yoq">
              Hech narsa topilmadi
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
