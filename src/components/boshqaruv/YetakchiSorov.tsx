'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { sorovRad, sorovTasdiq } from '@/lib/boshqaruv/yetakchi-sorov-actions'
import { safeCall } from '@/lib/net'

const XATO = { ok: false, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }

/** Yetakchi so‘roviga qaror: tasdiqlash yoki sababi bilan rad etish */
export function YetakchiSorov({ id, savol }: { id: number; savol: string }) {
  const router = useRouter()
  const [h, setH] = useState<'' | 'ha' | 'rad'>('')
  const [sabab, setSabab] = useState('')
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      const r = await safeCall(f, XATO)
      if (!r.ok) return setXato(r.message)
      setH('')
      router.refresh()
    })
  return (
    <div className="yks__t">
      {h === 'ha' && <p>{savol}</p>}
      {h === 'rad' && <textarea className="inp" rows={2} maxLength={300} value={sabab} placeholder="Sababi (yetakchiga yuboriladi)" aria-label="Rad etish sababi" onChange={(e) => setSabab(e.target.value)} />}
      {h ? (
        <>
          <button type="button" className={`btn btn-sm ${h === 'ha' ? 'btn-primary' : 'btn-red'}`} disabled={pending} onClick={() => bajar(() => (h === 'ha' ? sorovTasdiq(id) : sorovRad(id, sabab)))}>
            {h === 'ha' ? 'Ha, tasdiqlansin' : 'Rad etish'}
          </button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setH('')}>Bekor qilish</button>
        </>
      ) : (
        <>
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setH('ha')}>Tasdiqlash</button>
          <button type="button" className="btn btn-sm btn-ghost" onClick={() => setH('rad')}>Rad etish</button>
        </>
      )}
      {xato && <p className="err" role="alert">{xato}</p>}
    </div>
  )
}
