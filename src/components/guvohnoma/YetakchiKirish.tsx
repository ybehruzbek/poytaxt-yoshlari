'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { yetakchiChiqish, yetakchiKirish, yetakchiParol } from '@/app/(frontend)/actions/yetakchi'
import { NET_ERR, safeCall } from '@/lib/net'
import { TIL_EVENT } from '@/lib/til/til'

import { TelegramTasdiq } from '../telegram/TelegramTasdiq'

/** Yetakchi kabinetiga kirish: login va parol yoki (parol unutilganda) Telegram tasdig‘i */
export function YetakchiKirish() {
  const router = useRouter()
  const [xabar, setXabar] = useState('')
  const [tg, setTg] = useState(false)
  const [bot, setBot] = useState(true)
  const [urinish, setUrinish] = useState(0)
  const [korinsin, setKorinsin] = useState(false)
  const [pending, start] = useTransition()
  const bajar = (f: () => Promise<{ ok: boolean; message: string }>) =>
    start(async () => {
      setXabar('')
      const r = await safeCall(f, { ok: false, message: NET_ERR })
      if (r.ok) {
        window.dispatchEvent(new Event(TIL_EVENT)) // botda tanlangan til kirish bilan qo‘yiladi
        return router.refresh()
      }
      setXabar(r.message)
      setUrinish((n) => n + 1) // Telegram havolasi bir martalik: tasdiqlash boshidan boshlanadi
    })
  return (
    <form
      className="az-form kb-kirish"
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        if (!tg) bajar(() => yetakchiParol(String(fd.get('login') ?? ''), String(fd.get('parol') ?? '')))
      }}
    >
      <h2 className="az-form-title">Kabinetga kirish</h2>
      {tg ? (
        <>
          <p>Ariza topshirgan Telegram hisobingizni tasdiqlang.</p>
          <TelegramTasdiq key={urinish} izoh="Botda “Start” tugmasini bosing va kelgan 6 xonali kodni shu yerga yozing." onHolat={setBot} onTasdiq={(t) => bajar(() => yetakchiKirish(t))} />
          {!bot && <p role="status">Telegram orqali kirish hozir ishlamayapti. Iltimos, birozdan keyin qayta urinib ko‘ring.</p>}
        </>
      ) : (
        <>
          <label className="az-field">
            <span>Login (guvohnoma raqami)</span>
            <input name="login" autoComplete="username" maxLength={20} placeholder="Y-2026-0001" required />
          </label>
          <label className="az-field">
            <span>Parol</span>
            <input name="parol" type={korinsin ? 'text' : 'password'} autoComplete="current-password" maxLength={60} required />
          </label>
          <label className="az-check">
            <input type="checkbox" checked={korinsin} onChange={(e) => setKorinsin(e.target.checked)} />
            <span>Parolni ko‘rsatish</span>
          </label>
          <button type="submit" className="yk-t" disabled={pending}>
            {pending ? 'Tekshirilmoqda…' : 'Kirish'}
          </button>
        </>
      )}
      {xabar && (
        <p className="az-msg" role="alert">
          {xabar}
        </p>
      )}
      <button
        type="button"
        className="yk-hav"
        onClick={() => {
          setTg(!tg)
          setXabar('')
        }}
      >
        {tg ? 'Login va parol bilan kirish' : 'Parolni unutdingizmi? Telegram orqali kirish'}
      </button>
    </form>
  )
}

export function Chiqish() {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await safeCall(async () => (await yetakchiChiqish(), true), false)
          router.refresh()
        })
      }
    >
      Chiqish
    </button>
  )
}
