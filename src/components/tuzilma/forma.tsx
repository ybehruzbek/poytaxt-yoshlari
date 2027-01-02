'use client'

import { type FormEvent, type ReactNode, useRef, useState, useTransition } from 'react'

import { NET_ERR, safeCall } from '@/lib/net'
import { type Azo, type Ish, OYLAR } from '@/lib/tuzilma/tur'

export type TuzilmaQiymat = { id: number; name: string; kind: string; direction: string; direction2: string; scope: string; place: string; founded: number; founder: string; official: string; history: string; goal: string; size: number; total: number; girls: number; often: string; meet: string; meetPlace: string; join: string; gives: string; works: Ish[]; results: string; plan: string; headName: string; headPhone: string; headRole: string; headSince: number; headStudy: string; headAbout: string; headPublic: boolean; team: Azo[]; telegram: string; instagram: string; logo: boolean; needs: string[]; problem: string }

type Javob = { ok: boolean; message: string; errors?: Record<string, string> }
type Maydon = { n: string; t: string; izoh?: string; kerak?: boolean; children: ReactNode }
export const yillar = (dan: number, yil: number) => Array.from({ length: yil - dan + 1 }, (_, i) => yil - i)

/** Qadamma-qadam to‘ldiriladigan shakl: hamma qadam bitta <form> ichida, faqat bittasi ko‘rinadi. Keyingisiga o‘tishda shu qadamning majburiy savollari tekshiriladi */
export function useQadamlar(soni: number, amal: (fd: FormData) => Promise<Javob>, tugadi: () => void, ozgardi?: (f: HTMLFormElement) => void) {
  const [xato, setXato] = useState<Record<string, string>>({})
  const [xabar, setXabar] = useState<Javob | null>(null)
  const [qadam, setQadam] = useState(0)
  const [pending, start] = useTransition()
  const ref = useRef<HTMLFormElement>(null)
  const M = ({ n, t, izoh, kerak, children }: Maydon) => (
    <label className="az-field">
      <span>{t}{kerak && <i aria-hidden="true"> *</i>}</span>
      {children}
      {izoh && <small className="az-izoh">{izoh}</small>}
      {xato[n] && <em className="az-err" role="alert">{xato[n]}</em>}
    </label>
  )
  const p = (n: string, kerak = false) => ({ name: n, 'data-kerak': kerak || undefined, 'aria-invalid': !!xato[n] || undefined })
  const ot = (k: number) => {
    setQadam(k)
    ref.current?.scrollIntoView({ block: 'start' })
  }
  const oldinga = () => {
    const e: Record<string, string> = {}
    for (const x of ref.current?.querySelectorAll<HTMLInputElement>(`[data-qadam="${qadam}"] [data-kerak]`) ?? []) if (x.type === 'checkbox' ? !x.checked : !x.value.trim()) e[x.name] = 'Shu savolga javob bering.'
    setXato(e)
    setXabar(null)
    if (Object.keys(e).length) setTimeout(() => ref.current?.querySelector<HTMLElement>(`[data-qadam="${qadam}"] [aria-invalid=true]`)?.focus(), 50)
    else ot(qadam + 1)
  }
  const forma = {
    ref,
    method: 'post' as const,
    className: 'az-form is-uzun tz-form',
    noValidate: true,
    onChange: (e: FormEvent<HTMLFormElement>) => {
      // to‘ldirilgan maydon ostidagi xato darhol yo‘qoladi
      const n = (e.target as unknown as HTMLInputElement).name
      if (n && xato[n]) setXato(({ [n]: _, ...q }) => q)
      else if (!n && Object.keys(xato).some((k) => k.startsWith('oy'))) setXato((x) => Object.fromEntries(Object.entries(x).filter(([k]) => !k.startsWith('oy'))))
      const f = e.currentTarget
      if (ozgardi) setTimeout(() => ozgardi(f), 0)
    },
    onSubmit: (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault()
      if (qadam < soni - 1) return oldinga()
      const f = e.currentTarget
      const fd = new FormData(f)
      start(async () => {
        const r = await safeCall(() => amal(fd), { ok: false, message: NET_ERR, errors: {} } as Javob, fd)
        setXato(r.errors ?? {})
        setXabar(r)
        if (r.ok) return tugadi()
        // server topgan xato boshqa qadamda bo‘lsa, o‘sha qadam ochiladi
        setTimeout(() => {
          const x = f.querySelector<HTMLElement>('[aria-invalid=true]')
          const k = Number(x?.closest<HTMLElement>('[data-qadam]')?.dataset.qadam ?? qadam)
          if (k !== qadam) setQadam(k)
          setTimeout(() => x?.focus(), 50)
        }, 50)
      })
    },
  }
  const Pastki = (tugma: string) => (
    <>
      {xabar && <p className={xabar.ok ? 'az-korinish' : 'az-msg'} role={xabar.ok ? 'status' : 'alert'}>{xabar.message}</p>}
      <div className="tz-past">
        {qadam > 0 && <button type="button" className="yk-t is-oq" onClick={() => ot(qadam - 1)}>Orqaga</button>}
        {/* kalit har xil: “Davom etish” bosilganda brauzer yangi tugmani bosilgan deb hisoblamasin */}
        {qadam < soni - 1 ? <button key="d" type="button" className="yk-t" onClick={oldinga}>Davom etish</button> : <button key="y" type="submit" className="yk-t" disabled={pending}>{pending ? 'Yuborilmoqda…' : tugma}</button>}
      </div>
    </>
  )
  return { xato, M, p, forma, Pastki, qadam, ot }
}
type F = ReturnType<typeof useQadamlar>

/** Oy va yil: bitta yashirin maydonda YYYY-MM bo‘lib ketadi */
export function OyTanlash({ n, v, yil, p, kerak }: { n: string; v?: string; yil: number; p: F['p']; kerak?: boolean }) {
  const [oy, setOy] = useState(v?.slice(5) ?? '')
  const [y, setY] = useState(v?.slice(0, 4) || String(yil))
  const x = p(n)
  return (
    <span className="tz-oy">
      <select name="" aria-invalid={x['aria-invalid']} aria-label="Oy" value={oy} onChange={(e) => setOy(e.target.value)}><option value="">Oy</option>{OYLAR.map((t, k) => <option key={t} value={String(k + 1).padStart(2, '0')}>{t}</option>)}</select>
      <select name="" aria-label="Yil" value={y} onChange={(e) => setY(e.target.value)}>{yillar(Math.max(1990, yil - 9), yil).map((t) => <option key={t}>{t}</option>)}</select>
      <input type="hidden" name={n} data-kerak={kerak || undefined} value={oy ? `${y}-${oy}` : ''} />
    </span>
  )
}
