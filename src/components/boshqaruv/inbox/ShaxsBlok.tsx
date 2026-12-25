'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { shaxsBelgila } from '@/lib/boshqaruv/inbox-actions'
import { BAND, JINS } from '@/lib/shaxs'

import { Tanlov } from '../form/Pickers'

/** Jinsi va bandligi: arizachi ko‘rsatmagan yoki xato ko‘rsatgan bo‘lsa, xodim belgilaydi */
export function ShaxsBlok({ slug, id, jins, band, say }: { slug: string; id: number; jins: string; band: string; say: (t: string, bad?: boolean) => void }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  const saqla = (maydon: 'gender' | 'band', v: string) =>
    start(async () => {
      const r = await shaxsBelgila(slug, id, maydon, v).catch(() => ({ ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }))
      say(r.message, !r.ok)
      router.refresh()
    })
  return (
    <div className="ix__shaxs" aria-busy={pending}>
      <Tanlov value={jins} onChange={(v) => saqla('gender', v)} ariaLabel="Jinsi" empty="Jinsi ko‘rsatilmagan" options={JINS.map((x) => ({ v: x.v, t: x.t }))} />
      <Tanlov value={band} onChange={(v) => saqla('band', v)} ariaLabel="O‘qishi yoki ishi" empty="O‘qishi yoki ishi ko‘rsatilmagan" options={BAND.map((x) => ({ v: x.v, t: x.t }))} />
    </div>
  )
}
