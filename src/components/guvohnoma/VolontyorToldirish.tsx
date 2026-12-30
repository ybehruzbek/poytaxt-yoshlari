'use client'

import { useState, useTransition } from 'react'

import { volontyorToldir } from '@/app/(frontend)/actions/volontyor-toldir'
import { SuratField } from '@/components/azolik/Client'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { ShaxsMaydonlari } from '@/components/volontyorlik/ShaxsMaydonlari'
import { NET_ERR, safeCall } from '@/lib/net'
import type { Jins } from '@/lib/shaxs'

/** Eski shaklda ariza bergan volontyor: guvohnoma uchun ism, sana va surat */
export function VolontyorToldirish({ token, jins }: { token: string; jins: Jins | null }) {
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <form
      method="post"
      className="az-form is-uzun gv-surat"
      noValidate
      onChange={() => setXato('')}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => volontyorToldir(token, fd), { ok: false, message: NET_ERR }, fd)
          if (r.ok) window.location.reload()
          else setXato(r.message)
        })
      }}
    >
      <p className="az-form-title">Guvohnoma uchun ma’lumot</p>
      <p className="az-izoh">Volontyorlikka arizangiz qabul qilingan. Quyidagilarni to‘ldirsangiz, guvohnomangiz darhol tayyor bo‘ladi va Telegramingizga ham yuboriladi.</p>
      <ShaxsMaydonlari jinsi={jins} />
      <SuratField majburiy />
      <TelegramTasdiq majburiy izoh="Ariza bergan Telegram hisobingizni tasdiqlang." />
      {xato && (
        <p className="az-msg" role="alert">
          {xato}
        </p>
      )}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Tayyorlanmoqda…' : 'Guvohnomani olish'}
        <span className="ic">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        </span>
      </button>
    </form>
  )
}
