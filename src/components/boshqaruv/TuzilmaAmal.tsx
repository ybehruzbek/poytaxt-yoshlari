'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaChiqar, tuzilmaQaytar, tuzilmaRahbari, tuzilmaRoyxatga } from '@/lib/boshqaruv/tuzilma-actions'
import { NET_ERR, safeCall } from '@/lib/net'

type R = { ok: boolean; message: string }
type Oyna = '' | 'ha' | 'tuzatish' | 'rad' | 'chiqar' | 'rahbar'
const MATN: Record<Exclude<Oyna, ''>, { savol: string; tugma: string; qizil?: boolean; sabab?: boolean }> = {
  ha: { savol: 'Tuzilma reyestrga kiritiladi, unga va rahbariga guvohnoma beriladi. Davom etilsinmi?', tugma: 'Ha, ro‘yxatdan o‘tkazilsin' },
  tuzatish: { savol: 'Nimani tuzatish kerakligini yozing: u rahbarga yuboriladi.', tugma: 'Tuzatishga qaytarish', sabab: true },
  rad: { savol: 'Rad etish sababini yozing: u rahbarga yuboriladi.', tugma: 'Rad etish', qizil: true, sabab: true },
  chiqar: { savol: 'Tuzilma sahifasi yopiladi, tuzilma, rahbar va hamma a’zolar guvohnomasi bekor bo‘ladi. Sababini yozing.', tugma: 'Ro‘yxatdan chiqarish', qizil: true, sabab: true },
  rahbar: { savol: 'Yangi rahbarni a’zolar orasidan tanlang. Hozirgi rahbar tanlansa, guvohnomasi bir yilga yangilanadi.', tugma: 'Tasdiqlash' },
}

/** Tuzilma bo‘yicha qarorlar: ariza uchun yoki ro‘yxatdan o‘tgani uchun */
export function TuzilmaAmal({ id, royxatda, azolar = [], ogoh }: { id: number; royxatda: boolean; azolar?: { id: number; ism: string }[]; /** qarordan oldin aytiladigan gap */ ogoh?: string }) {
  const router = useRouter()
  const [o, setO] = useState<Oyna>('')
  const [sabab, setSabab] = useState('')
  const [azo, setAzo] = useState('')
  const [x, setX] = useState<R | null>(null)
  const [pending, start] = useTransition()
  const bajar = () =>
    start(async () => {
      const r = await safeCall(() => (o === 'ha' ? tuzilmaRoyxatga(id) : o === 'chiqar' ? tuzilmaChiqar(id, sabab) : o === 'rahbar' ? tuzilmaRahbari(id, Number(azo)) : tuzilmaQaytar(id, o === 'rad' ? 'rad' : 'tuzatish', sabab)), { ok: false, message: NET_ERR })
      setX(r)
      if (!r.ok) return
      setO('')
      router.refresh()
    })
  const och = (v: Oyna) => (setSabab(''), setX(null), setO(v))
  const m = o ? MATN[o] : null
  return (
    <div className="yks__t">
      {m ? (
        <>
          <p>{o === 'ha' && ogoh ? `${ogoh} ` : ''}{m.savol}</p>
          {m.sabab && <textarea className="inp" rows={2} maxLength={500} value={sabab} aria-label="Sababi" onChange={(e) => setSabab(e.target.value)} />}
          {o === 'rahbar' && (
            <select className="inp" value={azo} aria-label="Yangi rahbar" onChange={(e) => setAzo(e.target.value)}>
              <option value="" disabled>Tanlang</option>
              {azolar.map((k) => <option key={k.id} value={k.id}>{k.ism}</option>)}
            </select>
          )}
          <button type="button" className={`btn btn-sm ${m.qizil ? 'btn-red' : 'btn-primary'}`} disabled={pending || (o === 'rahbar' && !azo)} onClick={bajar}>{m.tugma}</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setO('')}>Bekor qilish</button>
        </>
      ) : royxatda ? (
        <>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('rahbar')}>Rahbarni almashtirish</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('chiqar')}>Ro‘yxatdan chiqarish</button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => och('ha')}>Ro‘yxatdan o‘tkazish</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('tuzatish')}>Tuzatishga qaytarish</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => och('rad')}>Rad etish</button>
        </>
      )}
      {x && <p className={x.ok ? undefined : 'err'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
    </div>
  )
}
