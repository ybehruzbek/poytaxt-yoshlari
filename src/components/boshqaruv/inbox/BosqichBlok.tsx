'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { bosqichBer, bosqichRad } from '@/lib/boshqaruv/bosqich-actions'
import type { BosqichArizasi } from '@/lib/boshqaruv/inbox'
import { BOSQICH_SABABLARI, darajaNomi } from '@/lib/guvohnoma/daraja'

import { xato } from '../amal'
import { Icon } from '../Icon'
import { Karta } from './Karta'

/** Bosqich arizasi bo‘yicha Kengash qarori: namunasi, bosqichni berish yoki sababi bilan rad etish */
export function BosqichBlok({ id, status, b, isAdmin, say, radBoldi }: { id: number; status: string; b: BosqichArizasi; isAdmin: boolean; say: (t: string, bad?: boolean) => void; radBoldi: (xabar: string) => void }) {
  const router = useRouter()
  const [sabab, setSabab] = useState(b.yetakchiIzohi)
  const [rad, setRad] = useState(false)
  const [pending, start] = useTransition()
  const ochiq = status === 'yangi' || status === 'tavsiya' || status === 'anketa'
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>, keyin?: (xabar: string) => void) =>
    start(async () => {
      const r = await f().catch(xato)
      if (r.ok && keyin) return keyin(r.message)
      say(r.message, !r.ok)
      if (r.ok) router.refresh()
    })
  return (
    <>
      {b.fayllar.length > 0 && (
        <div className="ix__block">
          <h3>Dalil fayllari</h3>
          {b.fayllar.map((f) => (
            <a key={f.url} className="ix__file" href={f.url} target="_blank" rel="noopener noreferrer">
              <Icon name="file" size={22} />
              <span>
                <b>{f.name}</b>
              </span>
              <Icon name="ext" size={16} />
            </a>
          ))}
        </div>
      )}
      {b.sabab && (
        <div className="ix__block">
          <h3>Rad etish sababi</h3>
          <p className="ix__body">{b.sabab}</p>
        </div>
      )}
      {ochiq && b.azo && (
        <div className="ix__block ix__guv">
          <h3>Kengash qarori</h3>
          {status === 'tavsiya' && <p>OTT yetakchisi hali tavsiya bermagan. Zarur bo‘lsa, uning javobini kutmasdan qaror qabul qilish mumkin.</p>}
          {status === 'anketa' && <p>Ariza ma’qullangan. A’zo anketani to‘ldirib yuborishi bilan bosqich o‘zi beriladi. Tugma unga eslatma yuboradi.</p>}
          <Karta tur="azo" id={b.azo} v={b.bosqich} bekor={false} namuna={b.bosqich} />
          {isAdmin ? (
            <div className="ix__tasdiq">
              <p>Yuqorida “{darajaNomi(b.bosqich)}” guvohnomasining namunasi. Tugma bosilgandan keyingina bosqich beriladi va guvohnoma a’zoga yuboriladi.</p>
              {rad ? (
                <>
                  <select className="inp" aria-label="Tayyor sabab" value="" onChange={(e) => setSabab(e.target.value)}>
                    <option value="">Tayyor sababni tanlash</option>
                    {[...(b.yetakchiIzohi ? [b.yetakchiIzohi] : []), ...BOSQICH_SABABLARI].map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <textarea className="inp" rows={3} maxLength={500} value={sabab} placeholder="Sababi a’zoga yuboriladi. Masalan: tadbirlarda qatnashganingizni tasdiqlovchi hujjat biriktirilmagan." onChange={(e) => setSabab(e.target.value)} aria-label="Rad etish sababi" />
                  <button type="button" className="btn btn-sm btn-red" disabled={pending} onClick={() => bajar(() => bosqichRad(id, sabab), radBoldi)}>
                    Rad etish va sababini yuborish
                  </button>
                  <button type="button" className="btn btn-sm btn-ghost" onClick={() => setRad(false)}>
                    Orqaga
                  </button>
                </>
              ) : (
                <>
                  <button type="button" className="btn btn-primary btn-sm" disabled={pending} onClick={() => bajar(() => bosqichBer(id))}>
                    <Icon name="check" size={16} />
                    {pending ? 'Bajarilmoqda…' : status === 'anketa' ? 'Anketani eslatish' : 'Bosqichni berish va a’zoga yuborish'}
                  </button>
                  <button type="button" className="ix__del" onClick={() => setRad(true)}>
                    Rad etish
                  </button>
                </>
              )}
            </div>
          ) : (
            <p>Qarorni administrator kiritadi.</p>
          )}
        </div>
      )}
    </>
  )
}
