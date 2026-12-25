'use client'

import { useState, useTransition } from 'react'

import { suratQoshish } from '@/app/(frontend)/actions/surat'
import { SuratField } from '@/components/azolik/Client'
import { NET_ERR, safeCall } from '@/lib/net'

/** Suratsiz guvohnomaga surat qo‘shish shakli */
export function SuratQoshish({ token }: { token: string }) {
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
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
      <button type="submit" className="btn btn-primary" disabled={pending}>
        {pending ? 'Yuklanmoqda…' : 'Suratni qo‘shish'}
      </button>
    </form>
  )
}
