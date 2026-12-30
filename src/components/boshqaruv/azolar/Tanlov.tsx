'use client'

import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { useTransition } from 'react'

import { Tanlov as Ochiladigan } from '../form/Pickers'

/** Saralash ro‘yxati: tanlov URL’dagi parametrga yoziladi, uzun ro‘yxat ichida qidiruv bor */
export function Tanlov({ nom, hammasi, qiymat, variantlar, boshsiz }: { nom: string; hammasi: string; qiymat: string; variantlar: { v: string; t: string; hint?: string }[]; /** bo‘sh tanlov yo‘q: “hammasi” variantlar ichida turadi */ boshsiz?: boolean }) {
  const router = useRouter()
  const path = usePathname()
  const sp = useSearchParams()
  const [pending, start] = useTransition()
  return (
    <Ochiladigan
      className={pending ? 'is-busy' : undefined}
      ariaLabel={hammasi}
      empty={boshsiz ? undefined : hammasi}
      value={qiymat}
      options={variantlar}
      onChange={(v) => {
        const n = new URLSearchParams(sp.toString())
        if (v) n.set(nom, v)
        else n.delete(nom)
        n.delete('sahifa')
        const s = n.toString()
        start(() => router.replace(`${path}${s ? `?${s}` : ''}`, { scroll: false }))
      }}
    />
  )
}
