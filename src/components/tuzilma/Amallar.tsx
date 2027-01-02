'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { azolikJavob, azolikSora, azolikTugat } from '@/app/(frontend)/actions/tuzilma'
import { tuzilmaTavsiya } from '@/app/(yetakchi)/tuzilma-amallar'
import { NET_ERR, safeCall } from '@/lib/net'

type R = { ok: boolean; message: string }
function useAmal() {
  const router = useRouter()
  const [x, setX] = useState<R | null>(null)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<R>, keyin?: () => void) =>
    start(async () => {
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      setX(r)
      if (!r.ok) return
      keyin?.()
      router.refresh()
    })
  const xabar = x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>
  return { bajar, pending, xabar, x }
}

/** A’zo bo‘lish arizasi: bitta tugma, ma’lumot guvohnomadan olinadi */
export function AzoBolish({ id }: { id: number }) {
  const { bajar, pending, xabar, x } = useAmal()
  return <>{xabar}{!x?.ok && <button type="button" className="yk-t" disabled={pending} onClick={() => bajar(() => azolikSora(id))}>Ariza yuborish</button>}</>
}

type Kishi = { id: number; ism: string; izoh: string }
/** Rahbar ko‘radigan arizalar va a’zolar ro‘yxati */
export function Azolar({ yangi, azolar }: { yangi: Kishi[]; azolar: (Kishi & { rahbar: boolean })[] }) {
  const { bajar, pending, xabar } = useAmal()
  const [ochiq, setOchiq] = useState(0)
  const [sabab, setSabab] = useState('')
  const sorov = (id: number, t: string, f: () => Promise<R>) =>
    ochiq === id && (
      <div className="tz-sabab">
        <textarea rows={2} maxLength={300} value={sabab} onChange={(e) => setSabab(e.target.value)} placeholder="Sababi (o‘ziga yuboriladi)" aria-label="Sababi" />
        <div className="yk-amal">
          <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(f, () => setOchiq(0))}>{t}</button>
          <button type="button" className="yk-t is-oq is-kich" onClick={() => setOchiq(0)}>Bekor qilish</button>
        </div>
      </div>
    )
  const och = (id: number) => (setSabab(''), setOchiq(id))
  return (
    <>
      {xabar}
      {yangi.length > 0 && (
        <section className="yk-k">
          <h2>A’zolikka arizalar</h2>
          <ul className="tz-azolar">
            {yangi.map((k) => (
              <li key={k.id}>
                <div><b data-asl="">{k.ism}</b><small>{k.izoh}</small></div>
                {ochiq !== k.id && (
                  <div className="yk-amal">
                    <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(() => azolikJavob(k.id, true))}>Qabul qilish</button>
                    <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => och(k.id)}>Rad etish</button>
                  </div>
                )}
                {sorov(k.id, 'Rad etish', () => azolikJavob(k.id, false, sabab))}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="yk-k">
        <h2>{`A’zolar: ${azolar.length}`}</h2>
        <ul className="tz-azolar">
          {azolar.map((k) => (
            <li key={k.id}>
              <div><b data-asl="">{k.ism}</b><small>{k.izoh}</small></div>
              {k.rahbar ? <span className="yk-n yashil">Rahbar</span> : ochiq !== k.id && <button type="button" className="yk-t is-oq is-kich" disabled={pending} onClick={() => och(k.id)}>Chiqarish</button>}
              {sorov(k.id, 'A’zolikni tugatish', () => azolikTugat(k.id, sabab))}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

export function Chiqish({ id }: { id: number }) {
  const { bajar, pending, xabar } = useAmal()
  const [sora, setSora] = useState(false)
  if (!sora) return <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(true)}>Tuzilmadan chiqish</button>
  return (
    <div>
      {xabar}
      <p>A’zolik guvohnomangiz bekor bo‘ladi. Davom etilsinmi?</p>
      <div className="yk-amal">
        <button type="button" className="yk-t is-kich" disabled={pending} onClick={() => bajar(() => azolikTugat(id))}>Ha, chiqaman</button>
        <button type="button" className="yk-t is-oq is-kich" onClick={() => setSora(false)}>Yo‘q</button>
      </div>
    </div>
  )
}

/** Yoshlar yetakchisining javobi */
export function Tavsiya({ id }: { id: number }) {
  const { bajar, pending, xabar } = useAmal()
  const [izoh, setIzoh] = useState('')
  const yubor = (j: 'ha' | 'tuzatish' | 'yoq') => bajar(() => tuzilmaTavsiya(id, j, izoh))
  return (
    <div className="tz-sabab">
      <label className="az-field">
        <span>Izohingiz (qaytarsangiz yoki rad etsangiz, sababini yozing)</span>
        <textarea rows={2} maxLength={500} value={izoh} onChange={(e) => setIzoh(e.target.value)} />
      </label>
      {xabar}
      <div className="tz-tugma">
        <button type="button" className="yk-t" disabled={pending} onClick={() => yubor('ha')}>Tasdiqlash</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('tuzatish')}>Tuzatishga qaytarish</button>
        <button type="button" className="yk-t is-oq" disabled={pending} onClick={() => yubor('yoq')}>Rad etish</button>
      </div>
    </div>
  )
}
