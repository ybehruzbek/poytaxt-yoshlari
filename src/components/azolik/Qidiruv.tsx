'use client'

import { useId, useMemo, useRef, useState } from 'react'

import { mosmi, qisqartma } from '@/lib/qidir'

import './qidiruv.css'

/** `t` — ko‘rinadigan nomi; berilmasa, qiymatning o‘zi */
/** `soz` — ko‘rinmaydigan, faqat qidiruvda ishlatiladigan boshqa nomlari */
export type Variant = { v: string; t?: string; izoh?: string; soz?: string }
type P = {
  id?: string
  /** shaklda yuboriladigan maydon nomi; saralash ro‘yxatida kerak emas */
  name?: string
  variantlar: Variant[]
  /** ro‘yxat oxiridagi “ro‘yxatda yo‘q” bandi (qiymati “boshqa”) */
  boshqa?: string
  /** bo‘sh tanlov nomi: “Barcha hududlar”; berilsa, ro‘yxat boshida turadi */
  hammasi?: string
  belgi?: string
  xato?: boolean
  onTanla?: (v: string) => void
}

const RAQAM = /^\d+/
const FILIAL = /filial|fakultet|kampus/i

/**
 * Saytdagi uzun ro‘yxatlar uchun yagona tanlov: bosib tanlanadi yoki yozib qidiriladi (nomning istalgan qismi,
 * hudud yoki TDYU kabi qisqartma, kirillda ham). Tanlov `name` maydonida yuboriladi.
 */
export function Qidiruv({ id, name, variantlar, boshqa, hammasi, belgi, xato, onTanla }: P) {
  const [matn, setMatn] = useState('')
  const [tanlangan, setTanlangan] = useState('')
  const [ochiq, setOchiq] = useState(false)
  const [faol, setFaol] = useState(0)
  const royxat = useRef<HTMLUListElement>(null)
  const lid = useId()
  const s = tanlangan ? '' : matn
  const topilgan = useMemo<{ v: string; t: string; izoh?: string }[]>(() => {
    const nom = (x: Variant) => x.t ?? x.v
    const aniq = variantlar.filter((x) => qisqartma(s, nom(x))).sort((x, y) => +FILIAL.test(x.v) - +FILIAL.test(y.v) || x.v.length - y.v.length) // qisqartma birinchi chiqadi: avval OTTning o‘zi, keyin filiallari
    // “17” yozilsa, avval 17-maktab, keyin 117 va 170 chiqadi
    const son = RAQAM.exec(s.trim())?.[0]
    if (son) aniq.push(...variantlar.filter((x) => RAQAM.exec(nom(x))?.[0] === son && mosmi(s, nom(x))))
    const l = [...aniq, ...variantlar.filter((x) => !aniq.includes(x) && mosmi(s, nom(x), x.izoh, x.soz))].map((x) => ({ v: x.v, t: nom(x), izoh: x.izoh }))
    return [...(hammasi && !s ? [{ v: '', t: hammasi }] : []), ...l, ...(boshqa ? [{ v: 'boshqa', t: boshqa }] : [])]
  }, [s, variantlar, boshqa, hammasi])

  const siljit = (n: number) => {
    setFaol(n)
    requestAnimationFrame(() => royxat.current?.children[n]?.scrollIntoView({ block: 'nearest' }))
  }
  const tanla = (o: { v: string; t: string }) => {
    setTanlangan(o.v)
    setMatn(o.v ? o.t : '')
    setFaol(0)
    setOchiq(false)
    onTanla?.(o.v)
  }

  // yozib, ro‘yxatdan bosmasdan chiqib ketsa: bitta mos nom bo‘lsa, o‘sha tanlanadi
  const chiqish = () => {
    setOchiq(false)
    const mos = topilgan.filter((x) => x.v && x.v !== 'boshqa')
    if (!tanlangan && matn.trim().length > 2 && mos.length === 1) return tanla(mos[0])
    const son = /^\d+(?=\D{0,2}(maktab)?$)/i.exec(matn.trim())?.[0]
    const shu = son ? mos.filter((x) => RAQAM.exec(x.t)?.[0] === son) : []
    if (!tanlangan && shu.length === 1) tanla(shu[0])
  }

  return (
    <div className="az-q">
      {name && <input type="hidden" name={name} value={tanlangan} />}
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
        placeholder={belgi ?? hammasi ?? 'Tanlang yoki nomini yozing'}
        value={matn}
        onFocus={() => setOchiq(true)}
        onClick={() => setOchiq(true)}
        onBlur={chiqish}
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
      {matn ? (
        <button type="button" className="az-q__b" aria-label="Tozalash" onMouseDown={(e) => e.preventDefault()} onClick={() => tanla({ v: '', t: '' })}>
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="m7 7 10 10M17 7 7 17" />
          </svg>
        </button>
      ) : (
        <span className="az-q__b" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="m6 9 6 6 6-6" />
          </svg>
        </span>
      )}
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
