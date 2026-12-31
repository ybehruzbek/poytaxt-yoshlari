'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { bosqichRadBirdan } from '@/lib/boshqaruv/bosqich-actions'
import { BOSQICH_SABABLARI } from '@/lib/guvohnoma/daraja'

import { xato } from '../amal'
import { Icon } from '../Icon'

export type Tavsiyasiz = { id: number; ism: string; joy: string; bosqich: string; sabab: string }

/** Yetakchi tavsiya bermagan bosqich arizalari: ro‘yxat ko‘rib chiqiladi, keraksizi olib tashlanadi, bitta tasdiq bilan rad etiladi */
export function BirdanRad({ l }: { l: Tavsiyasiz[] }) {
  const router = useRouter()
  const [och, setOch] = useState(false)
  const [chiqarilgan, setChiqarilgan] = useState<Set<number>>(new Set())
  const [umumiy, setUmumiy] = useState('')
  const [sora, setSora] = useState(false)
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const tanlangan = l.filter((a) => !chiqarilgan.has(a.id))
  if (!l.length && !x) return null
  const almashtir = (id: number) => (setSora(false), setChiqarilgan((o) => {
    const n = new Set(o)
    if (!n.delete(id)) n.add(id)
    return n
  }))
  return (
    <div className="guruh birdan">
      {l.length > 0 && (
        <div className="guruh__bosh">
          <Icon name="users" size={20} />
          <div>
            <b>Yetakchi tavsiya bermagan: {l.length}</b>
          </div>
          <button type="button" className="btn btn-sm btn-ghost" aria-expanded={och} onClick={() => (setOch(!och), setSora(false))}>{och ? 'Yopish' : 'Birdan rad etish'}</button>
        </div>
      )}
      {och && l.length > 0 && (
        <>
          <label>
            Arizachiga boradigan sabab
            <select className="inp" value={umumiy} disabled={pending} onChange={(e) => (setSora(false), setUmumiy(e.target.value))}>
              <option value="">Har kimga yetakchisi yozgan sabab</option>
              {BOSQICH_SABABLARI.map((s) => <option key={s} value={`${s}.`}>Hammaga: {s}</option>)}
            </select>
          </label>
          <ul className="birdan__l">
            {l.map((a) => (
              <li key={a.id}>
                <label>
                  <input type="checkbox" checked={!chiqarilgan.has(a.id)} disabled={pending} onChange={() => almashtir(a.id)} />
                  <span>
                    <b>{a.ism}</b>
                    <small>“{a.bosqich}”, {a.joy}</small>
                    <small>Sababi: {umumiy || a.sabab}</small>
                  </span>
                </label>
              </li>
            ))}
          </ul>
          {sora ? (
            <>
              <p>{tanlangan.length} ta ariza rad etilib, har biriga sababi Telegram orqali yuborilsinmi? Qaytarib bo‘lmaydi.</p>
              <div className="birdan__t">
                <button
                  type="button"
                  className="btn btn-sm btn-red"
                  disabled={pending}
                  onClick={() =>
                    start(async () => {
                      const r = await bosqichRadBirdan(tanlangan.map((a) => ({ id: a.id, sabab: umumiy || a.sabab }))).catch(xato)
                      setX(r)
                      setSora(false)
                      setChiqarilgan(new Set())
                      if (r.ok) setOch(false)
                      router.refresh()
                    })
                  }
                >
                  {pending ? 'Bajarilmoqda…' : `Ha, ${tanlangan.length} tasi rad etilsin`}
                </button>
                <button type="button" className="btn btn-sm btn-ghost" disabled={pending} onClick={() => setSora(false)}>Yo‘q</button>
              </div>
            </>
          ) : (
            <button type="button" className="btn btn-sm btn-primary" disabled={!tanlangan.length} onClick={() => setSora(true)}>Tanlangan {tanlangan.length} tasini rad etish</button>
          )}
        </>
      )}
      {x && <p role="status" className={x.ok ? 'birdan__ok' : 'birdan__xato'}>{x.message}</p>}
    </div>
  )
}
