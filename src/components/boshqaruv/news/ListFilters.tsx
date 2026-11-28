'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { Tanlov } from '../form/Pickers'
import { Icon } from '../Icon'

type Opt = { value: string; t: string }

/** Qidiruv (yozib turganda 300 ms kutib), turkum, tur va tartib — URL parametrlarida saqlanadi */
export function ListFilters(props: { q: string; turkum: string; tur: string; tartib: string; categories: Opt[]; kinds: Opt[] }) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  const [q, setQ] = useState(props.q)
  const [pending, start] = useTransition()

  const push = (patch: Record<string, string>) => {
    const n = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) (v ? n.set(k, v) : n.delete(k))
    n.delete('sahifa')
    const s = n.toString()
    start(() => router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false }))
  }

  useEffect(() => {
    if (q === props.q) return
    const t = setTimeout(() => push({ q: q.trim() }), 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q])

  return (
    <>
      <label className={pending ? 'field-search is-busy' : 'field-search'}>
        <Icon name="search" size={18} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Sarlavha bo‘yicha qidirish" aria-label="Qidirish" />
      </label>
      <Tanlov value={props.turkum} onChange={(v) => push({ turkum: v })} ariaLabel="Turkum" empty="Barcha turkumlar" options={props.categories.map((c) => ({ v: c.value, t: c.t }))} />
      <Tanlov value={props.tur} onChange={(v) => push({ tur: v })} ariaLabel="Turi" empty="Barcha turlar" options={props.kinds.map((c) => ({ v: c.value, t: c.t }))} />
      <Tanlov
        value={props.tartib}
        onChange={(v) => push({ tartib: v })}
        ariaLabel="Tartib"
        empty="Yangi avval"
        options={[
          { v: 'eski', t: 'Eski avval' },
          { v: 'tahrir', t: 'Oxirgi tahrirlangan' },
        ]}
      />
    </>
  )
}
