'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { fakultetNominiTuzat } from '@/app/(yetakchi)/amallar'
import { FAKULTET_MAX } from '@/lib/guvohnoma/lavozim'
import { NET_ERR, safeCall } from '@/lib/net'

/** Tashkilotdagi fakultetlar: nomi bir marta tuzatiladi va hamma koordinatorda o‘zgaradi */
export function Fakultetlar({ l }: { l: { nom: string; soni: number }[] }) {
  const router = useRouter()
  const [ochiq, setOchiq] = useState('')
  const [xabar, setXabar] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  const saqla = (eski: string, yangi: string) =>
    start(async () => {
      const r = await safeCall(() => fakultetNominiTuzat(eski, yangi), { ok: false, message: NET_ERR })
      setXabar(r)
      if (r.ok) setOchiq('')
      router.refresh()
    })
  return (
    <section className="yk-k yk-fak">
      <h2>Fakultetlar</h2>
      <p className="yk-izoh">Nomida xato bo‘lsa, shu yerda bir marta tuzating: undagi hamma koordinatorda o‘zgaradi va yangi guvohnomasi yuboriladi. Bitta fakultet ikki xil yozilgan bo‘lsa, ikkalasiga bir xil nom bering, ular birlashadi.</p>
      {xabar && <p className={xabar.ok ? 'yk-ok' : 'yk-xato'} role="status">{xabar.message}</p>}
      <ul className="yk-l">
        {l.map((x) => (
          <li key={x.nom}>
            {ochiq === x.nom ? (
              <form
                className="yk-fak-f"
                onSubmit={(e) => {
                  e.preventDefault()
                  saqla(x.nom, String(new FormData(e.currentTarget).get('nom') ?? ''))
                }}
              >
                <input name="nom" defaultValue={x.nom} maxLength={FAKULTET_MAX} required list="yk-fakultetlar" aria-label="Fakultetning to‘g‘ri nomi" />
                <button type="submit" className="yk-t is-kich" disabled={pending}>{pending ? 'Saqlanmoqda…' : `Saqlash (${x.soni})`}</button>
                <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => setOchiq('')}>Bekor qilish</button>
              </form>
            ) : (
              <>
                <div>
                  <b>{x.nom}</b>
                  <span>{x.soni} nafar koordinator va arizachi</span>
                </div>
                <button type="button" className="yk-t is-oq is-kich" onClick={() => (setXabar(null), setOchiq(x.nom))}>Nomini tuzatish</button>
              </>
            )}
          </li>
        ))}
      </ul>
      <datalist id="yk-fakultetlar">{l.map((x) => <option key={x.nom} value={x.nom} />)}</datalist>
    </section>
  )
}
