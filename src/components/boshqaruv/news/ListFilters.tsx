'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

import { Tanlov } from '../form/Pickers'
import { SearchBox } from '../inbox/SearchBox'

type Opt = { value: string; t: string }

/** Qidiruv (yozib turganda 300 ms kutib), turkum, tur va tartib — URL parametrlarida saqlanadi */
export function ListFilters(props: { q: string; turkum: string; tur: string; tartib: string; categories: Opt[]; kinds: Opt[] }) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  const [, start] = useTransition()

  const push = (patch: Record<string, string>) => {
    const n = new URLSearchParams(sp.toString())
    for (const [k, v] of Object.entries(patch)) (v ? n.set(k, v) : n.delete(k))
    n.delete('sahifa')
    const s = n.toString()
    start(() => router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false }))
  }

  return (
    <>
      <SearchBox q={props.q} placeholder="Sarlavha bo‘yicha qidirish" />
      <Tanlov value={props.turkum} onChange={(v) => push({ turkum: v })} ariaLabel="Turkum" empty="Barcha turkumlar" options={props.categories.map((c) => ({ v: c.value, t: c.t }))} />
      <Tanlov value={props.tur} onChange={(v) => push({ tur: v })} ariaLabel="Turi" empty="Barcha turlar" options={props.kinds.map((c) => ({ v: c.value, t: c.t }))} />
      <Tanlov
        value={props.tartib}
        onChange={(v) => push({ tartib: v })}
        ariaLabel="Tartib"
        empty="Yangi avval"
        options={[
          { v: 'korish', t: 'Ko‘p ko‘rilgan avval' },
          { v: 'eski', t: 'Eski avval' },
          { v: 'tahrir', t: 'Oxirgi tahrirlangan' },
        ]}
      />
    </>
  )
}
