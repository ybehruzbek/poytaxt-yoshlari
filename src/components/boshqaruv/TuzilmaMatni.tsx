'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { tuzilmaMatni } from '@/lib/boshqaruv/tuzilma-actions'
import { NET_ERR, safeCall } from '@/lib/net'
import { MATN, type MatnKaliti } from '@/lib/tuzilma/tur'

/** Saytda chiqadigan matnlarni tahrirlash: bitta shakl, o‘zgargan maydonlarigina saqlanadi */
export function TuzilmaMatni({ id, v, matn, ishlar }: { id: number; v: string; matn: Partial<Record<MatnKaliti, string>>; ishlar: string[] }) {
  const router = useRouter()
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  return (
    <details className="tz-matn">
      <summary>Saytdagi matnni tahrirlash</summary>
      <form
        key={v}
        onSubmit={(e) => {
          e.preventDefault()
          const f = new FormData(e.currentTarget)
          const m = Object.fromEntries(MATN.map((y) => [y.k, String(f.get(y.k) ?? '')]))
          start(async () => {
            const r = await safeCall(() => tuzilmaMatni(id, v, m, ishlar.map((_, i) => String(f.get(`ish${i}`) ?? '')), f.get('xabar') === 'on'), { ok: false, message: NET_ERR })
            setX(r)
            if (r.ok) router.refresh()
          })
        }}
      >
        {MATN.map((m) => (
          <label key={m.k}>
            <span>{m.t}</span>
            {m.rows === 1 ? <input className="inp" name={m.k} maxLength={m.max} defaultValue={matn[m.k] ?? ''} /> : <textarea className="inp" name={m.k} rows={m.rows} maxLength={m.max} defaultValue={matn[m.k] ?? ''} />}
          </label>
        ))}
        {ishlar.map((t, i) => <label key={i}><span>{`${i + 1}-tadbir nomi`}</span><input className="inp" name={`ish${i}`} maxLength={200} defaultValue={t} /></label>)}
        <label className="tz-belgila"><input type="checkbox" name="xabar" defaultChecked /><span>Rahbarga Telegram orqali xabar berilsin</span></label>
        <button type="submit" className="btn btn-sm btn-primary" disabled={pending}>{pending ? 'Saqlanmoqda…' : 'Saqlash'}</button>
      </form>
      {x && <p className={x.ok ? 'tz-ok' : 'err'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
    </details>
  )
}
