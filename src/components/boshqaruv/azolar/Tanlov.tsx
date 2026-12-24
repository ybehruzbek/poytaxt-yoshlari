'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

/** Saralash ro‘yxati: tanlov URL’dagi parametrga yoziladi */
export function Tanlov({ nom, hammasi, qiymat, variantlar }: { nom: string; hammasi: string; qiymat: string; variantlar: { v: string; t: string }[] }) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  const [pending, start] = useTransition()
  return (
    <select
      className="select"
      aria-label={hammasi}
      value={qiymat}
      disabled={pending}
      onChange={(e) => {
        const n = new URLSearchParams(sp.toString())
        if (e.target.value) n.set(nom, e.target.value)
        else n.delete(nom)
        n.delete('sahifa')
        const s = n.toString()
        start(() => router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false }))
      }}
    >
      <option value="">{hammasi}</option>
      {variantlar.map((x) => (
        <option key={x.v} value={x.v}>
          {x.t}
        </option>
      ))}
    </select>
  )
}
