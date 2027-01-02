'use client'

import { type FormEvent, type ReactNode, useState, useTransition } from 'react'

import { NET_ERR, safeCall } from '@/lib/net'
import { type Azo, type Ish, OYLAR } from '@/lib/tuzilma/tur'

export type TuzilmaQiymat = { id: number; name: string; kind: string; direction: string; direction2: string; scope: string; place: string; founded: number; size: number; often: string; goal: string; founder: string; history: string; headAbout: string; works: Ish[]; results: string; telegram: string; instagram: string; logo: boolean; headName: string; headPhone: string; headRole: string; headSince: number; headPublic: boolean; team: Azo[]; meet: string; meetPlace: string; join: string; gives: string; needs: string[] }
type Javob = { ok: boolean; message: string; errors?: Record<string, string> }
type Maydon = { n: string; t: string; izoh?: string; kerak?: boolean; children: ReactNode }

/** Tuzilma shakllarining umumiy qismi: maydon va xato ko‘rinishi, yuborish. Ariza ham, sahifani to‘ldirish ham shundan foydalanadi */
export function useForma(amal: (fd: FormData) => Promise<Javob>, tugadi: () => void) {
  const [xato, setXato] = useState<Record<string, string>>({})
  const [xabar, setXabar] = useState<Javob | null>(null)
  const [pending, start] = useTransition()
  const M = ({ n, t, izoh, kerak, children }: Maydon) => (
    <label className="az-field">
      <span>{t}{kerak && <i aria-hidden="true"> *</i>}</span>
      {children}
      {izoh && <small className="az-izoh">{izoh}</small>}
      {xato[n] && <em className="az-err" role="alert">{xato[n]}</em>}
    </label>
  )
  const p = (n: string) => ({ name: n, 'aria-invalid': !!xato[n] || undefined })
  const forma = {
    method: 'post' as const,
    className: 'az-form is-uzun tz-form',
    noValidate: true,
    onChange: (e: FormEvent<HTMLFormElement>) => {
      // to‘ldirilgan maydon ostidagi xato darhol yo‘qoladi
      const n = (e.target as unknown as HTMLInputElement).name
      if (n && xato[n]) setXato(({ [n]: _, ...q }) => q)
      else if (!n && Object.keys(xato).some((k) => k.startsWith('oy'))) setXato((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith('oy'))))
    },
    onSubmit: (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      const f = e.currentTarget
      const fd = new FormData(f)
      start(async () => {
        const r = await safeCall(() => amal(fd), { ok: false, message: NET_ERR, errors: {} } as Javob, fd)
        setXato(r.errors ?? {})
        setXabar(r)
        if (r.ok) tugadi()
        else setTimeout(() => f.querySelector<HTMLElement>('[aria-invalid=true]')?.focus(), 50)
      })
    },
  }
  const Yakun = (tugma: string) => (
    <>
      {xabar && <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>{xabar.message}</p>}
      <button type="submit" className="btn btn-primary" disabled={pending}>{pending ? 'Yuborilmoqda…' : tugma}</button>
    </>
  )
  return { xato, M, p, forma, Yakun }
}
type F = ReturnType<typeof useForma>
export const yillar = (dan: number, yil: number) => Array.from({ length: yil - dan + 1 }, (_, i) => yil - i)

/** Oy va yil: bitta yashirin maydonda YYYY-MM bo‘lib ketadi */
export function OyTanlash({ n, v, yil, p }: { n: string; v?: string; yil: number; p: F['p'] }) {
  const [oy, setOy] = useState(v?.slice(5) ?? '')
  const [y, setY] = useState(v?.slice(0, 4) || String(yil))
  return (
    <span className="tz-oy">
      <select {...p('')} aria-label="Oy" value={oy} onChange={(e) => setOy(e.target.value)}><option value="">Oy</option>{OYLAR.map((x, k) => <option key={x} value={String(k + 1).padStart(2, '0')}>{x}</option>)}</select>
      <select name="" aria-label="Yil" value={y} onChange={(e) => setY(e.target.value)}>{yillar(Math.max(1990, yil - 9), yil).map((x) => <option key={x}>{x}</option>)}</select>
      <input type="hidden" name={n} value={oy ? `${y}-${oy}` : ''} />
    </span>
  )
}
