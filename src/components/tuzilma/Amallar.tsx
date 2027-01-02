'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaTavsiya } from '@/app/(yetakchi)/tuzilma-amallar'
import { NET_ERR, safeCall } from '@/lib/net'
import { XULOSA } from '@/lib/tuzilma/tur'

/** Yoshlar yetakchisining javobi: tuzilma haqiqatan ishlayaptimi va arizaga qaror */
export function Tavsiya({ id }: { id: number }) {
  const router = useRouter()
  const [xulosa, setXulosa] = useState('')
  const [izoh, setIzoh] = useState('')
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const yubor = (j: 'ha' | 'tuzatish' | 'yoq') =>
    start(async () => {
      const r = await safeCall(() => tuzilmaTavsiya(id, j, xulosa, izoh), { ok: false, message: NET_ERR })
      setX(r)
      if (r.ok) router.refresh()
    })
  return (
    <div className="tz-sabab">
      <fieldset className="tz-kop">
        <legend>Bu tuzilma haqiqatan ishlayaptimi?</legend>
        <div>{XULOSA.map((v) => <label key={v.v}><input type="radio" name={`xulosa${id}`} value={v.v} checked={xulosa === v.v} onChange={() => setXulosa(v.v)} /><span>{v.t}</span></label>)}</div>
      </fieldset>
      <label className="az-field">
        <span>Izohingiz (qaytarsangiz yoki rad etsangiz, sababini yozing)</span>
        <textarea rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
      </label>
      <small>Xulosangizni faqat Kengash ko‘radi. Qaytarish yoki rad etish sababi tuzilma rahbariga yuboriladi.</small>
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <div className="tz-tugma">
        <button type="button" className="yk-t" disabled={pending} onClick={() => yubor('ha')}>Kengashga yuborish</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('tuzatish')}>Tuzatishga qaytarish</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('yoq')}>Rad etish</button>
      </div>
    </div>
  )
}
