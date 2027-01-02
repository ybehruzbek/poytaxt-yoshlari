'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { ozSorovQaror } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'

/** Koordinator o‘zi so‘ragan to‘g‘rilash: eski va yangi qiymat, tasdiqlash yoki sababi bilan rad etish */
export function OzSorov({ id, ism, l }: { id: number; ism: string; l: { k: string; t: string; eski: string; yangi: string }[] }) {
  const router = useRouter()
  const [rad, setRad] = useState(false)
  const [sabab, setSabab] = useState('')
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const bajar = (ha: boolean) => start(async () => {
    const r = await safeCall(() => ozSorovQaror(id, ha, sabab), { ok: false, message: NET_ERR })
    setX(r)
    if (r.ok) router.refresh()
  })
  return (
    <div className="yk-k tz-sabab">
      <h3 data-asl="">{ism}</h3>
      <dl className="oz-farq">{l.map((d) => <div key={d.k}><dt>{d.t}</dt><dd><span>{d.eski || 'ko‘rsatilmagan'}</span><b>{d.yangi || 'olib tashlansin'}</b></dd></div>)}</dl>
      {rad && <label className="az-field"><span>Sababi: u koordinatorga yuboriladi</span><textarea rows={2} maxLength={300} value={sabab} onChange={(e) => setSabab(e.target.value)} /></label>}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
      <div className="tz-tugma">
        {rad ? (
          <>
            <button type="button" className="yk-t" disabled={pending} onClick={() => bajar(false)}>Rad etish</button>
            <button type="button" className="yk-t is-oq" onClick={() => setRad(false)}>Bekor qilish</button>
          </>
        ) : (
          <>
            <button type="button" className="yk-t" disabled={pending} onClick={() => bajar(true)}>Tasdiqlash</button>
            <button type="button" className="yk-t is-oq" onClick={() => (setX(null), setRad(true))}>Rad etish</button>
          </>
        )}
      </div>
    </div>
  )
}
