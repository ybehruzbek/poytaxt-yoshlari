'use client'

import { useRouter } from 'next/navigation'
import { type FormEvent, useEffect, useState, useTransition } from 'react'

import { ijroAmal } from '@/app/(yetakchi)/amallar'
import { NET_ERR, safeCall } from '@/lib/net'
import { IJRO_MATN, NATIJA, NATIJA_MIN } from '@/lib/yetakchi/ijro-matn'

const FAYL = 'image/jpeg,image/png,image/webp,.pdf,.doc,.docx'
type Oyna = 'xabar' | 'izoh' | 'natija' | 'qaytar'
const NOMI: Record<Oyna, string> = { xabar: 'Murojaatchiga yozish', izoh: 'Kengashga izoh', natija: 'Natijani yuborish', qaytar: 'Kengashga qaytarish' }

/** Kengashdan kelgan murojaat bo‘yicha yetakchi amallari */
export function IjroAmal({ id, holat, telegram }: { id: number; holat: 'yetakchida' | 'natija' | 'qabul'; telegram: boolean }) {
  const router = useRouter()
  const [o, setO] = useState<Oyna | ''>('')
  const [fayl, setFayl] = useState('')
  const [x, setX] = useState<{ ok: boolean; message: string } | null>(null)
  const [pending, start] = useTransition()
  useEffect(() => {
    const t = setInterval(() => document.visibilityState === 'visible' && router.refresh(), 15_000)
    return () => clearInterval(t)
  }, [router])
  const yubor = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const fd = new FormData(e.currentTarget)
    fd.set('id', String(id))
    fd.set('amal', o)
    start(async () => {
      const r = await safeCall(() => ijroAmal(fd), { ok: false, message: NET_ERR }, fd)
      setX(r)
      if (r.ok) (setO(''), setFayl(''))
      router.refresh()
    })
  }
  if (holat === 'qabul') return null
  const l: Oyna[] = holat === 'natija' ? ['izoh'] : [...(telegram ? (['xabar'] as const) : []), 'natija', 'izoh', 'qaytar']
  return (
    <section className="yk-k yk-ijro-a">
      {!o && <div className="yk-tugmalar">{l.map((v) => <button key={v} type="button" className={v === 'natija' ? 'yk-t is-kich' : 'yk-t is-oq is-kich'} onClick={() => (setO(v), setX(null))}>{NOMI[v]}</button>)}</div>}
      {o && (
        <form className="yk-f" method="post" onSubmit={yubor}>
          <h2>{NOMI[o]}</h2>
          {o === 'natija' && (
            <fieldset>
              <legend>Murojaat bo‘yicha natija</legend>
              {Object.entries(NATIJA).map(([v, t]) => <label key={v} className="yk-radio"><input type="radio" name="natija" value={v} required /> {t}</label>)}
            </fieldset>
          )}
          <label htmlFor="yk-ijro-m">{{ xabar: 'Xabar matni', izoh: 'Izoh yoki savol', natija: 'Nima qilindi, kim bilan gaplashildi, nima natija bo‘ldi', qaytar: 'Qaytarish sababi' }[o]}</label>
          <textarea id="yk-ijro-m" name="matn" rows={o === 'natija' ? 7 : 4} maxLength={IJRO_MATN} minLength={o === 'natija' ? NATIJA_MIN : o === 'qaytar' ? 10 : 2} required />
          <small>{{ xabar: 'Murojaatchiga Telegram bot orqali boradi, javobi shu yerda ko‘rinadi.', izoh: 'Faqat Kengash ko‘radi.', natija: 'Kengash tekshirib, murojaatchiga yakuniy javobni yuboradi.', qaytar: 'Masala tashkilotingiz vakolatiga kirmasa, sababini yozib qaytaring.' }[o]}</small>
          {(o === 'xabar' || o === 'natija') && (
            <label className="yk-t is-oq is-kich">
              {fayl ? fayl.slice(0, 30) : o === 'natija' ? 'Tasdiqlovchi hujjat biriktirish' : 'Fayl biriktirish'}
              <input type="file" name="fayl" accept={FAYL} onChange={(e) => setFayl(e.target.files?.[0]?.name ?? '')} />
            </label>
          )}
          <div className="yk-oxir">
            <button type="submit" className="yk-t" disabled={pending}>{pending ? 'Yuborilmoqda…' : 'Yuborish'}</button>
            <button type="button" className="yk-t is-oq" onClick={() => (setO(''), setFayl(''))}>Bekor qilish</button>
          </div>
        </form>
      )}
      {x && <p className={x.ok ? 'yk-ok' : 'yk-xato'} role={x.ok ? 'status' : 'alert'}>{x.message}</p>}
    </section>
  )
}
