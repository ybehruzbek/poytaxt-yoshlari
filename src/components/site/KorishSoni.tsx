'use client'

import { useEffect, useState } from 'react'

import { son } from '@/lib/tgchat/xodim-matn'

export type Sonlar = { koris: number; ulash: number }
/** Ko‘rish yoki ulashish sanalgach, sahifadagi sonlar shu xabar bilan yangilanadi */
export const SONLAR = 'yangilik-sonlari'

const Koz = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
)
const Ulash = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M20 12v6a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-6M12 15V4M8 8l4-4 4 4" />
  </svg>
)

/** Ko‘z belgisi bilan ko‘rishlar soni: yangilik kartalarida */
export function KorishSoni({ n }: { n: number | undefined }) {
  if (n === undefined) return null
  return (
    <span className="ks" title="Ko‘rishlar soni">
      <Koz />
      {son(n)}
      <span className="sr-only"> marta ko‘rildi</span>
    </span>
  )
}

/** Maqola ichida: ko‘rish va ulashishlar. Sahifa keshda turgani uchun aniq son ochilganda serverdan olinadi */
export function MaqolaSonlari({ id, bosh }: { id: number; bosh: Sonlar }) {
  const [s, setS] = useState(bosh)
  useEffect(() => {
    const on = (e: Event) => setS((e as CustomEvent<Sonlar>).detail)
    window.addEventListener(SONLAR, on)
    const c = new AbortController()
    void fetch(`/api/korish?id=${id}`, { signal: c.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((x: Sonlar | null) => x && setS((h) => ({ koris: Math.max(h.koris, x.koris), ulash: Math.max(h.ulash, x.ulash) })))
      .catch(() => null)
    return () => {
      c.abort()
      window.removeEventListener(SONLAR, on)
    }
  }, [id])
  return (
    <>
      <span className="ks">
        <Koz />
        {son(s.koris)} marta ko‘rildi
      </span>
      <span className="ks">
        <Ulash />
        {son(s.ulash)} marta ulashildi
      </span>
    </>
  )
}

/** Serverga yuboradi; qaytgan sonlar sahifada darhol ko‘rinadi */
export async function sanat(t: 'news' | 'albums' | 'videos' | 'ulash', id: number): Promise<void> {
  const r = await fetch(`/api/korish?t=${t}&id=${id}`, { method: 'POST', keepalive: true }).catch(() => null)
  if (r?.status !== 200) return
  const x = (await r.json().catch(() => null)) as Sonlar | null
  if (x) window.dispatchEvent(new CustomEvent(SONLAR, { detail: x }))
}
