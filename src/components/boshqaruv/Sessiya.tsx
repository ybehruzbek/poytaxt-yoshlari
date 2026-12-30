'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'

import { LoginForm } from './LoginForm'

const DAQIQA = 60_000
/** Muddat shuncha qolganda uzaytiriladi */
const UZAYTIRISH = 80 * DAQIQA
/** Oxirgi harakatdan keyin shuncha vaqt xodim ishlayapti deb hisoblanadi */
const FAOL = 30 * DAQIQA

/**
 * Kirish muddati (2 soat): xodim ishlab turgan bo‘lsa, o‘zi uzayadi. Uzoq harakatsizlikdan keyin tugasa, shu sahifaning o‘zida
 * parol so‘raladi, yozilgan matn joyida qoladi. Botda parolsiz ochilgan sessiya uzaytirilmaydi.
 */
export function Sessiya({ qoldi, email, botda }: { qoldi: number; email: string; botda: boolean }) {
  const el = useRef<HTMLDialogElement>(null)
  const tugash = useRef(0)
  const harakat = useRef(0)
  const band = useRef(false)
  const [ochiq, setOchiq] = useState(false)

  useEffect(() => {
    tugash.current = Date.now() + qoldi * 1000
  }, [qoldi])

  useEffect(() => {
    harakat.current = Date.now()
    const h = () => (harakat.current = Date.now())
    const tekshir = async () => {
      const q = tugash.current - Date.now()
      if (q <= 0) {
        if (!el.current?.open) {
          setOchiq(true)
          el.current?.showModal()
        }
        return
      }
      if (botda || band.current || q > UZAYTIRISH || Date.now() - harakat.current > FAOL) return
      band.current = true
      try {
        const r = await fetch('/api/users/refresh-token', { method: 'POST', credentials: 'include' })
        const x = r.ok ? ((await r.json()) as { exp?: number }) : null
        if (x?.exp) tugash.current = x.exp * 1000
      } catch {
        // aloqa yo‘q: keyingi daqiqada qayta uriniladi
      } finally {
        band.current = false
      }
    }
    const korindi = () => document.visibilityState === 'visible' && void tekshir()
    const t = window.setInterval(tekshir, 30_000)
    for (const n of ['pointerdown', 'keydown'] as const) window.addEventListener(n, h, { passive: true })
    document.addEventListener('visibilitychange', korindi)
    window.addEventListener('focus', korindi)
    return () => {
      window.clearInterval(t)
      for (const n of ['pointerdown', 'keydown'] as const) window.removeEventListener(n, h)
      document.removeEventListener('visibilitychange', korindi)
      window.removeEventListener('focus', korindi)
    }
  }, [botda])

  return (
    <dialog ref={el} className="sessiya" aria-labelledby="sessiya-t" onCancel={(e) => e.preventDefault()}>
      <h2 id="sessiya-t">Kirish muddati tugadi</h2>
      <p>Yozganlaringiz sahifada turibdi. Davom etish uchun parolingizni kiriting.</p>
      {ochiq && (
        <LoginForm
          email={email}
          onKirdi={() => {
            tugash.current = Date.now() + 2 * 60 * DAQIQA
            harakat.current = Date.now()
            el.current?.close()
            setOchiq(false)
          }}
        />
      )}
      <Link href="/boshqaruv/kirish" prefetch={false}>
        Boshqa hisob bilan kirish
      </Link>
    </dialog>
  )
}
