'use client'

import { useState, useTransition } from 'react'

import { suratQoshish } from '@/app/(frontend)/actions/surat'
import { SuratField } from '@/components/azolik/Client'
import { TelegramTasdiq } from '@/components/telegram/TelegramTasdiq'
import { NET_ERR, safeCall } from '@/lib/net'

/** Guvohnomaga surat qo‘shish yoki almashtirish shakli. Surat bor bo‘lsa, tugma bosilgandan keyin ochiladi. */
export function SuratQoshish({ token, bor }: { token: string; bor: boolean }) {
  const [ochiq, setOchiq] = useState(!bor)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  if (!ochiq)
    return (
      <button type="button" className="btn btn-ghost gv-almash" onClick={() => setOchiq(true)}>
        Suratni almashtirish
      </button>
    )
  return (
    <form
      className="az-form is-uzun gv-surat"
      noValidate
      onChange={() => setXato('')}
      onSubmit={(e) => {
        e.preventDefault()
        const fd = new FormData(e.currentTarget)
        start(async () => {
          const r = await safeCall(() => suratQoshish(token, fd), { ok: false, message: NET_ERR })
          if (r.ok) window.location.reload()
          else setXato(r.message)
        })
      }}
    >
      <SuratField majburiy err={xato} />
      {bor && <TelegramTasdiq majburiy izoh="Suratni faqat guvohnoma egasi almashtirishi uchun Telegram hisobingiz tasdiqlanadi." />}
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuklanmoqda…' : bor ? 'Suratni almashtirish' : 'Suratni qo‘shish'}
      </button>
    </form>
  )
}
