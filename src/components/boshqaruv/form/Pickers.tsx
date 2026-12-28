'use client'

import { mosmi, qisqartma } from '@/lib/qidir'
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { Icon } from '../Icon'

/**
 * Boshqaruv paneli uchun brauzerning o'z <select> va <input type="datetime-local"> o'rniga:
 * brauzer tilidan qat'i nazar o'zbekcha, panel uslubida (Tanlov — ochiluvchi ro'yxat, SanaVaqt — kalendar + soat).
 * Klaviatura: ↑ ↓ Enter Esc, harf bosilsa shu harfdan boshlanadigan bandga o'tadi; tashqariga bosilsa yopiladi.
 */

/** Tashqariga bosish va Esc — yopish */
function useDismiss(open: boolean, ref: React.RefObject<HTMLElement | null>, close: () => void) {
  useEffect(() => {
    if (!open) return
    const onDoc = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('mousedown', onDoc)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', onDoc)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, ref, close])
}

/** Pastda joy yetmasa — oyna tugmaning tepasida ochiladi */
function useFlip(open: boolean, ref: React.RefObject<HTMLElement | null>, h: number) {
  const [up, setUp] = useState(false)
  useLayoutEffect(() => {
    if (!open || !ref.current) return
    const r = ref.current.getBoundingClientRect()
    setUp(window.innerHeight - r.bottom < h + 16 && r.top > h + 16)
  }, [open, ref, h])
  return up
}

const Chev = () => (
  <span className="pk-chev" aria-hidden="true">
    <Icon name="down" size={16} />
  </span>
)

/* =============================== TANLOV (select) =============================== */

export type TanlovOpt = { v: string; t: string; hint?: string }

type TanlovProps = {
  id?: string
  value: string
  onChange: (v: string) => void
  options: TanlovOpt[]
  /** bo'sh qiymat (“Tanlang…”, “Barcha turkumlar”) — ro'yxat boshida */
  empty?: string
  ariaLabel?: string
  invalid?: boolean
  className?: string
}

export function Tanlov({ id, value, onChange, options, empty, ariaLabel, invalid, className }: TanlovProps) {
  const all = useMemo(() => (empty !== undefined ? [{ v: '', t: empty }, ...options] : options), [empty, options])
  const [open, setOpen] = useState(false)
  const [act, setAct] = useState(0)
  const [q, setQ] = useState('')
  const box = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const lid = useId()
  const up = useFlip(open, box, 320)
  const close = () => {
    setOpen(false)
    setQ('')
  }
  useDismiss(open, box, close)

  const searchable = all.length > 8
  const shown = q ? all.filter((o) => mosmi(q, o.t, o.hint) || qisqartma(q, o.t)) : all
  const cur = all.find((o) => o.v === value)

  const openList = () => {
    setAct(Math.max(0, all.findIndex((o) => o.v === value)))
    setOpen(true)
  }
  const pick = (v: string) => {
    onChange(v)
    close()
    box.current?.querySelector<HTMLButtonElement>('.pk-btn')?.focus()
  }

  useEffect(() => {
    if (open) list.current?.querySelector<HTMLElement>(`[data-i="${act}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, act])

  const onKey = (e: React.KeyboardEvent) => {
    if (!open) {
      if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
        e.preventDefault()
        openList()
      }
      return
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAct((i) => Math.min(shown.length - 1, i + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setAct((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (shown[act]) pick(shown[act].v)
    } else if (e.key === 'Tab') close()
    else if (!searchable && e.key.length === 1) {
      const i = shown.findIndex((o) => o.t.toLowerCase().startsWith(e.key.toLowerCase()))
      if (i >= 0) setAct(i)
    }
  }

  return (
    <div className={`pk${open ? ' open' : ''}${up ? ' up' : ''}${className ? ` ${className}` : ''}`} ref={box} onKeyDown={onKey}>
      <button
        id={id}
        type="button"
        role="combobox"
        className={`pk-btn inp${invalid ? ' has-err' : ''}${cur && cur.v !== '' ? '' : ' is-empty'}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? lid : undefined}
        aria-activedescendant={open && !searchable && shown[act] ? `${lid}-${act}` : undefined}
        aria-label={ariaLabel && cur ? `${ariaLabel}: ${cur.t}` : ariaLabel}
        onClick={() => (open ? close() : openList())}
      >
        <span className="pk-val">{cur?.t ?? empty ?? 'Tanlang…'}</span>
        <Chev />
      </button>
      {open && (
        <div className="pk-pop">
          {searchable && (
            <label className="pk-q">
              <Icon name="search" size={16} />
              <input
                autoFocus
                role="combobox"
                aria-expanded
                aria-controls={lid}
                aria-autocomplete="list"
                aria-activedescendant={shown[act] ? `${lid}-${act}` : undefined}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value)
                  setAct(0)
                }}
                placeholder="Qidirish"
                aria-label="Ro‘yxatdan qidirish"
              />
            </label>
          )}
          <ul className="pk-list" role="listbox" id={lid} ref={list} aria-label={ariaLabel}>
            {shown.map((o, i) => (
              <li
                key={o.v || '∅'}
                id={`${lid}-${i}`}
                data-i={i}
                role="option"
                aria-selected={o.v === value}
                className={`${i === act ? 'is-act' : ''}${o.v === '' ? ' is-none' : ''}`}
                onMouseEnter={() => setAct(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(o.v)}
              >
                <span>
                  {o.t}
                  {o.hint && <small>{o.hint}</small>}
                </span>
                {o.v === value && <Icon name="check" size={16} />}
              </li>
            ))}
            {!shown.length && <li className="pk-none">Hech narsa topilmadi</li>}
          </ul>
        </div>
      )}
    </div>
  )
}

/* =========================== SANAVAQT (date / datetime) =========================== */

const OYLAR = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr']
const HAFTA = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya']
const p2 = (n: number) => String(n).padStart(2, '0')

/** "2026-11-28" yoki "2026-11-28T17:39" → qismlar (brauzer vaqti) */
function parse(v: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2}))?/.exec(v)
  return m ? { y: +m[1], mo: +m[2] - 1, d: +m[3], h: m[4] ? +m[4] : 9, mi: m[5] ? +m[5] : 0 } : null
}
const build = (y: number, mo: number, d: number, h: number, mi: number, time: boolean) =>
  `${y}-${p2(mo + 1)}-${p2(d)}${time ? `T${p2(h)}:${p2(mi)}` : ''}`

/** Ko'rinishi: “28-noyabr, 2026 · 17:39” */
const label = (v: string, time: boolean) => {
  const x = parse(v)
  if (!x) return ''
  return `${x.d}-${OYLAR[x.mo].toLowerCase()}, ${x.y}${time ? ` · ${p2(x.h)}:${p2(x.mi)}` : ''}`
}

type SanaProps = {
  id?: string
  /** "YYYY-MM-DD" yoki "YYYY-MM-DDTHH:mm" (bo'sh — tanlanmagan) */
  value: string
  onChange: (v: string) => void
  time?: boolean
  invalid?: boolean
  placeholder?: string
}

export function SanaVaqt({ id, value, onChange, time = false, invalid, placeholder = 'Sanani tanlang' }: SanaProps) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  const up = useFlip(open, box, 400)
  useDismiss(open, box, () => setOpen(false))

  const cur = parse(value)
  const now = new Date()
  const [view, setView] = useState({ y: now.getFullYear(), mo: now.getMonth() })

  const show = () => {
    const c = parse(value)
    setView(c ? { y: c.y, mo: c.mo } : { y: now.getFullYear(), mo: now.getMonth() })
    setOpen(true)
  }
  const shift = (n: number) => setView(({ y, mo }) => ({ y: y + Math.floor((mo + n) / 12), mo: (((mo + n) % 12) + 12) % 12 }))

  // oy kunlari to'ri: dushanbadan boshlanadi, 6 hafta
  const first = new Date(view.y, view.mo, 1)
  const lead = (first.getDay() + 6) % 7
  const cells = Array.from({ length: 42 }, (_, i) => new Date(view.y, view.mo, 1 - lead + i))

  const h = cur?.h ?? 9
  const mi = cur?.mi ?? 0
  const setDay = (d: Date) => {
    onChange(build(d.getFullYear(), d.getMonth(), d.getDate(), h, mi, time))
    if (!time) setOpen(false)
  }
  const setTime = (nh: number, nmi: number) => {
    const c = cur ?? { y: now.getFullYear(), mo: now.getMonth(), d: now.getDate() }
    onChange(build(c.y, c.mo, c.d, nh, nmi, true))
  }
  const today = () => {
    const n = new Date()
    onChange(build(n.getFullYear(), n.getMonth(), n.getDate(), time ? n.getHours() : 0, time ? n.getMinutes() : 0, time))
    setView({ y: n.getFullYear(), mo: n.getMonth() })
    if (!time) setOpen(false)
  }

  const same = (a: Date, y: number, mo: number, d: number) => a.getFullYear() === y && a.getMonth() === mo && a.getDate() === d

  return (
    <div className={`pk pk-date${open ? ' open' : ''}${up ? ' up' : ''}`} ref={box}>
      <button
        id={id}
        type="button"
        className={`pk-btn inp${invalid ? ' has-err' : ''}${cur ? '' : ' is-empty'}`}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => (open ? setOpen(false) : show())}
      >
        <span className="pk-val">{cur ? label(value, time) : placeholder}</span>
        <span className="pk-chev" aria-hidden="true">
          <Icon name="calendar" size={17} />
        </span>
      </button>
      {open && (
        <div className={`pk-pop pk-cal${time ? ' with-time' : ''}`} role="dialog" aria-label="Sana tanlash">
          <div className="pk-cal-main">
            <div className="pk-cal-head">
              <button type="button" className="pk-nav is-yr" onClick={() => shift(-12)} aria-label="Oldingi yil">
                <Icon name="chev" size={15} />
                <Icon name="chev" size={15} />
              </button>
              <button type="button" className="pk-nav" onClick={() => shift(-1)} aria-label="Oldingi oy">
                <Icon name="chev" size={16} />
              </button>
              <div className="pk-cal-title" aria-live="polite">
                {OYLAR[view.mo]} {view.y}
              </div>
              <button type="button" className="pk-nav is-next" onClick={() => shift(1)} aria-label="Keyingi oy">
                <Icon name="chev" size={16} />
              </button>
              <button type="button" className="pk-nav is-yr is-next" onClick={() => shift(12)} aria-label="Keyingi yil">
                <Icon name="chev" size={15} />
                <Icon name="chev" size={15} />
              </button>
            </div>
            <div className="pk-week" aria-hidden="true">
              {HAFTA.map((w) => (
                <span key={w}>{w}</span>
              ))}
            </div>
            <div className="pk-days">
              {cells.map((c) => {
                const out = c.getMonth() !== view.mo
                const sel = cur && same(c, cur.y, cur.mo, cur.d)
                const tod = same(c, now.getFullYear(), now.getMonth(), now.getDate())
                return (
                  <button
                    key={c.toDateString()}
                    type="button"
                    className={`${out ? 'is-out' : ''}${sel ? ' is-sel' : ''}${tod ? ' is-today' : ''}`}
                    aria-pressed={!!sel}
                    aria-label={`${c.getDate()}-${OYLAR[c.getMonth()].toLowerCase()}, ${c.getFullYear()}`}
                    onClick={() => setDay(c)}
                  >
                    {c.getDate()}
                  </button>
                )
              })}
            </div>
            <div className="pk-cal-foot">
              <button type="button" onClick={today}>
                {time ? 'Hozir' : 'Bugun'}
              </button>
              {value && (
                <button type="button" className="is-clear" onClick={() => onChange('')}>
                  Tozalash
                </button>
              )}
              {time && (
                <button type="button" className="is-done" onClick={() => setOpen(false)}>
                  Tayyor
                </button>
              )}
            </div>
          </div>
          {time && (
            <div className="pk-time" aria-label="Vaqt">
              <TimeCol label="Soat" n={24} value={h} onPick={(x) => setTime(x, mi)} />
              <TimeCol label="Daqiqa" n={60} step={5} value={mi} onPick={(x) => setTime(h, x)} />
            </div>
          )}
        </div>
      )}
    </div>
  )
}

/** Soat / daqiqa ustuni: tanlangani ko'rinadigan joyga aylanadi; daqiqa 5 daqiqalik qadam bilan (aniq qiymat ham ko'rinadi) */
function TimeCol({ label, n, step = 1, value, onPick }: { label: string; n: number; step?: number; value: number; onPick: (x: number) => void }) {
  const ref = useRef<HTMLDivElement>(null)
  const vals = Array.from({ length: n / step }, (_, i) => i * step)
  if (!vals.includes(value)) vals.splice(vals.findIndex((x) => x > value) === -1 ? vals.length : vals.findIndex((x) => x > value), 0, value)
  useEffect(() => {
    ref.current?.querySelector<HTMLElement>('.is-sel')?.scrollIntoView({ block: 'center' })
  }, [value])
  return (
    <div className="pk-tcol">
      <span>{label}</span>
      <div ref={ref} role="listbox" aria-label={label}>
        {vals.map((x) => (
          <button key={x} type="button" role="option" aria-selected={x === value} className={x === value ? 'is-sel' : undefined} onClick={() => onPick(x)}>
            {p2(x)}
          </button>
        ))}
      </div>
    </div>
  )
}
