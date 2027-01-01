'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { Icon } from './Icon'

/**
 * Kiriş şakli. Payload'ning öz kiriş manziliga yuboriladi: sessiya cookie'sini Payload qöyadi,
 * xato urinishlar manzil bo‘yicha sanaladi (lib/rest-himoya.ts).
 */
export function LoginForm({ email, joyida, onKirdi }: { email?: string; joyida?: boolean; onKirdi?: () => void }) {
  const router = useRouter()
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  // ikki bosqichli kirish: parol to‘g‘ri, endi kod kutilyapti
  const [ikki, setIkki] = useState<{ id: string; yuborildi: boolean } | null>(null)

  const kirdi = () => {
    // joyida — so‘ralgan sahifaning o‘zida kiriladi: manzil o‘zgarmaydi
    if (onKirdi) onKirdi()
    else if (!joyida) router.replace('/boshqaruv')
    router.refresh()
  }

  async function kodYubor(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setErr(null)
    try {
      const r = await fetch('/api/users/login-tasdiq', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: ikki?.id, kod: String(f.get('kod') ?? '').trim(), eslab: f.get('eslab') === 'on' }),
      })
      if (r.ok) return kirdi()
      if (r.status === 410) setIkki(null)
      setErr(
        r.status === 410
          ? 'Kodning muddati tugadi yoki u ko‘p marta noto‘g‘ri yozildi. Parolni qaytadan kiriting.'
          : r.status === 401
            ? 'Kod noto‘g‘ri. Tekshirib, qayta yozing.'
            : r.status === 429
              ? 'Urinishlar soni belgilangan chegaradan oshdi. 10 daqiqadan keyin qayta urinib ko‘ring.'
              : 'Kirish amalga oshmadi. Birozdan keyin qayta urinib ko‘ring.',
      )
    } catch {
      setErr('Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.')
    } finally {
      setBusy(false)
    }
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setErr(null)
    try {
      const r = await fetch('/api/users/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: String(f.get('email') ?? '').trim(), password: String(f.get('password') ?? '') }),
      })
      if (r.ok) return kirdi()
      const ikkinchi = r.status === 403 ? ((await r.json().catch(() => null)) as { ikki?: { id: string; yuborildi: boolean } } | null)?.ikki : null
      if (ikkinchi) return setIkki(ikkinchi)
      setErr(
        r.status === 429
          ? 'Urinishlar soni belgilangan chegaradan oshdi. Panelni Telegram bot orqali oching yoki keyinroq qayta urinib ko‘ring.'
          : r.status === 401
            ? 'Elektron pochta yoki parol noto‘g‘ri. Parolni unutgan bo‘lsangiz, administrator yangisini beradi.'
            : 'Kirish amalga oshmadi. Birozdan keyin qayta urinib ko‘ring.',
      )
    } catch {
      setErr('Server bilan aloqa yo‘q. Internetni tekshirib, qayta urinib ko‘ring.')
    } finally {
      setBusy(false)
    }
  }

  if (ikki)
    return (
      <form key="kod" onSubmit={kodYubor}>
        <p className="kirish-izoh" role="status">
          {ikki.yuborildi ? 'Telegramingizga 6 xonali kod yuborildi. Kod 5 daqiqa amal qiladi.' : 'Telegramga kod yuborib bo‘lmadi. Zaxira kodlaringizdan birini yozing yoki birozdan keyin qayta urinib ko‘ring.'}
        </p>
        <div className="f">
          <label className="lbl" htmlFor="kod">
            {ikki.yuborildi ? 'Kod' : 'Zaxira kod'}
          </label>
          <input className="inp" id="kod" name="kod" autoComplete="one-time-code" autoCapitalize="characters" spellCheck={false} maxLength={20} required autoFocus aria-describedby="kod-izoh" />
          <p className="kirish-izoh" id="kod-izoh">
            Telegram ochilmasa, zaxira kodlardan birini yozing.
          </p>
        </div>
        <label className="tgp__x">
          <input type="checkbox" name="eslab" />
          <span>Shu qurilmada 30 kun kod so‘ralmasin. Umumiy kompyuterda belgilamang</span>
        </label>
        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
        <button className="btn btn-primary" type="submit" disabled={busy}>
          {busy ? 'Tekshirilmoqda…' : 'Tasdiqlash'}
        </button>
        <button
          className="btn btn-ghost"
          type="button"
          onClick={() => {
            setIkki(null)
            setErr(null)
          }}
        >
          Orqaga
        </button>
      </form>
    )

  return (
    <form key="parol" onSubmit={submit} noValidate={false}>
      <div className="f">
        <label className="lbl" htmlFor="email">
          Elektron pochta
        </label>
        <input className="inp" id="email" name="email" type="email" autoComplete="username" required autoFocus={!email} defaultValue={email} readOnly={!!email} />
      </div>
      <div className="f">
        <label className="lbl" htmlFor="password">
          Parol
        </label>
        <div className="inp-wrap">
          <input className="inp" id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required autoFocus={!!email} />
          <button className="inp-eye" type="button" onClick={() => setShow((s) => !s)} aria-label={show ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}>
            <Icon name={show ? 'eye-off' : 'eye'} size={18} />
          </button>
        </div>
      </div>
      {err && (
        <p className="err" role="alert">
          {err}
        </p>
      )}
      <button className="btn btn-primary" type="submit" disabled={busy}>
        {busy ? 'Tekshirilmoqda…' : 'Kirish'}
      </button>
    </form>
  )
}
