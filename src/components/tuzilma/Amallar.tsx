'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaTavsiya, xatlovBelgila, xulosaYangila } from '@/app/(yetakchi)/tuzilma-amallar'
import { NET_ERR, safeCall } from '@/lib/net'
import { TASDIQ, XATLOV, XULOSA } from '@/lib/tuzilma/tur'

/** Yoshlar yetakchisining javobi: tuzilma haqiqatan ishlayaptimi va arizaga qaror */
export function Tavsiya({ id }: { id: number }) {
  const router = useRouter()
  const [xulosa, setXulosa] = useState('')
  const [izoh, setIzoh] = useState('')
  const [tasdiq, setTasdiq] = useState<string[]>([])
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const yubor = (j: 'ha' | 'tuzatish' | 'yoq') =>
    start(async () => {
      const r = await safeCall(() => tuzilmaTavsiya(id, j, xulosa, izoh, tasdiq), { ok: false, message: NET_ERR })
      setX(r)
      if (r.ok) router.refresh()
    })
  return (
    <div className="tz-sabab">
      <fieldset className="tz-kop">
        <legend>Bu tuzilma haqiqatan ishlayaptimi?</legend>
        <div>{XULOSA.map((v) => <label key={v.v}><input type="radio" name={`xulosa${id}`} value={v.v} checked={xulosa === v.v} onChange={() => setXulosa(v.v)} /><span>{v.t}</span></label>)}</div>
      </fieldset>
      <fieldset className="tz-kop is-tasdiq">
        <legend>Tasdiqlashdan oldin tekshiring</legend>
        <div>{TASDIQ.map((v) => <label key={v.v}><input type="checkbox" checked={tasdiq.includes(v.v)} onChange={(e) => setTasdiq((o) => (e.target.checked ? [...o, v.v] : o.filter((z) => z !== v.v)))} /><span>{v.t}</span></label>)}</div>
      </fieldset>
      <label className="az-field">
        <span>Izohingiz (qaytarsangiz yoki rad etsangiz, sababini yozing)</span>
        <textarea rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
      </label>
      <small>Guvohnoma Sizning tasdig‘ingizsiz berilmaydi. Xulosangizni faqat Kengash ko‘radi. Qaytarish yoki rad etish sababi tuzilma rahbariga yuboriladi.</small>
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <div className="tz-tugma">
        <button type="button" className="yk-t" disabled={pending} onClick={() => yubor('ha')}>Tasdiqlab, Kengashga yuborish</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('tuzatish')}>Tuzatishga qaytarish</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('yoq')}>Rad etish</button>
      </div>
    </div>
  )
}

/** Xatlovdagi bitta tuzilma: haqiqatan bormi. Bosilgan zahoti saqlanadi */
export function XatlovJavobi({ id, hozir }: { id: number; hozir: string }) {
  const [v, setV] = useState(hozir)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <div className="tz-xat" role="group" aria-label="Haqiqatan bormi">
      {XATLOV.map((q) => (
        <button key={q.v} type="button" aria-pressed={v === q.v} disabled={pending} onClick={() => start(async () => {
          const r = await safeCall(() => xatlovBelgila(id, q.v), { ok: false, message: NET_ERR })
          setXato(r.ok ? '' : r.message)
          if (r.ok) setV(q.v)
        })}>{q.t}</button>
      ))}
      {xato && <p className="yk-xato" role="alert">{xato}</p>}
    </div>
  )
}

/** Ro‘yxatdan o‘tgan tuzilma bo‘yicha yetakchi xulosasini yangilash */
export function XulosaYangilash({ id, hozir }: { id: number; hozir: string }) {
  const router = useRouter()
  const [v, setV] = useState(hozir)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <div className="tz-sabab">
      <fieldset className="tz-kop" aria-label="Xulosa">
        <div>{XULOSA.map((q) => <label key={q.v}><input type="radio" name={`x${id}`} checked={v === q.v} onChange={() => setV(q.v)} /><span>{q.t}</span></label>)}</div>
      </fieldset>
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <div>
        <button type="button" className="yk-t is-kich" disabled={pending || !v || v === hozir} onClick={() => start(async () => {
          const r = await safeCall(() => xulosaYangila(id, v), { ok: false, message: NET_ERR })
          setX(r)
          if (r.ok) router.refresh()
        })}>Saqlash</button>
      </div>
    </div>
  )
}
