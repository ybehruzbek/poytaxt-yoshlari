'use client'

import { useState, useTransition } from 'react'

import { suratQoshish } from '@/app/(frontend)/actions/surat'
import { SuratField } from '@/components/azolik/Client'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { NET_ERR, safeCall } from '@/lib/net'

/** Guvohnomaga surat qo‘shish yoki almashtirish shakli. Surat bor bo‘lsa, tugma bosilgandan keyin ochiladi. */
export function SuratQoshish({ token, bor, kabinet, tugma = 'Suratni almashtirish', rasmiy }: { rasmiy?: boolean; token: string; bor: boolean; kabinet?: boolean; tugma?: string }) {
  const [tasdiq, setTasdiq] = useState(!kabinet)
  const [ochiq, setOchiq] = useState(!bor)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  if (!ochiq)
    return (
      <button type="button" className="btn btn-ghost gv-almash" onClick={() => setOchiq(true)}>
        {tugma}
      </button>
    )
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
          const r = await safeCall(() => suratQoshish(token, fd), { ok: false, message: NET_ERR }, fd)
          if ('tasdiq' in r) setTasdiq(true) // kabinetga kirganiga 10 daqiqadan oshgan
          if (r.ok) window.location.reload()
          else setXato(r.message)
        })
      }}
    >
      <SuratField majburiy rasmiy={rasmiy} err={xato} />
      {tasdiq && <TelegramTasdiq majburiy izoh="Suratni faqat guvohnoma egasi qo‘yishi uchun Telegram hisobingiz tasdiqlanadi." />}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuklanmoqda…' : bor ? 'Suratni almashtirish' : 'Suratni qo‘shish'}
      </button>
    </form>
  )
}
