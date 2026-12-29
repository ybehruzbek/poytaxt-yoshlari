'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { elonYubor } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'

export function ElonForma({ soni, max, bugun }: { soni: number; max: number; bugun: boolean }) {
  const router = useRouter()
  const [matn, setMatn] = useState('')
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  if (bugun && !x?.ok) return <p className="yk-yopiq">Bugungi xabarlar soni tugadi. Keyingisini ertaga yuborishingiz mumkin.</p>
  return (
    <form
      method="post"
      className="yk-f"
      onSubmit={(e) => {
        e.preventDefault()
        if (matn.trim().length >= 10) setSora(true)
        else setX({ ok: false, message: 'E’lon matnini to‘liqroq yozing.' })
      }}
    >
      <label htmlFor="yk-elon">E’lon matni</label>
      <textarea id="yk-elon" rows={7} maxLength={max} value={matn} placeholder="Nima, qachon va qayerda bo‘lishini yozing" onChange={(e) => (setMatn(e.target.value), setSora(false))} />
      <small>{matn.length} / {max}</small>
      {sora ? (
        <div className="yk-tasdiq">
          <p>E’lon {soni} a’zoga yuborilsinmi? Yuborilgandan keyin qaytarib bo‘lmaydi.</p>
          <button type="button" className="yk-t" disabled={pending} onClick={() => start(async () => {
            const r = await safeCall(() => elonYubor(matn), { ok: false, message: NET_ERR })
            setX(r)
            setSora(false)
            if (r.ok) setMatn('')
            router.refresh()
          })}>{pending ? 'Yuborilmoqda…' : 'Ha, yuborilsin'}</button>
          <button type="button" className="yk-t is-oq" onClick={() => setSora(false)}>Bekor qilish</button>
        </div>
      ) : (
        <button type="submit" className="yk-t" disabled={!soni}>Yuborish</button>
      )}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role="status">{x.message}</p>}
    </form>
  )
}
