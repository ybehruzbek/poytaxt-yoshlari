'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { NET_ERR, safeCall } from '@/lib/net'

import './chiq.css'

/** Menyudagi “Chiqish”: a’zo va yetakchi kabinetida bir xil. Adashib bosilganda chiqib ketmasligi uchun bir marta so‘raladi */
export function Chiq({ amal, izoh }: { amal: () => Promise<void>; izoh?: string }) {
  const router = useRouter()
  const [sora, setSora] = useState(false)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  if (!sora)
    return (
      <button type="button" className="chiq" onClick={() => setSora(true)}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M10 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h4M15 8l4 4-4 4M19 12H10" />
        </svg>
        <span>Chiqish</span>
      </button>
    )
  return (
    <div className="chiq-s" role="group" aria-label="Kabinetdan chiqish">
      <p>Kabinetdan chiqasizmi?</p>
      {izoh && <small>{izoh}</small>}
      {xato && <small role="alert">{xato}</small>}
      <div>
        <button
          type="button"
          autoFocus
          disabled={pending}
          onClick={() =>
            start(async () => {
              setXato('')
              if (!(await safeCall(async () => (await amal(), true), false))) return setXato(NET_ERR)
              router.refresh()
            })
          }
        >
          {pending ? 'Chiqilmoqda…' : 'Ha, chiqish'}
        </button>
        <button type="button" disabled={pending} onClick={() => setSora(false)}>
          Yo‘q
        </button>
      </div>
    </div>
  )
}
