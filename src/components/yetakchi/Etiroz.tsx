'use client'

import { useState, useTransition } from 'react'

import { reytingEtirozi } from '@/app/(yetakchi)/material-amallar'
import { NET_ERR, safeCall } from '@/lib/net'

export function Etiroz({ davr, oxiri }: { davr: string; oxiri: string }) {
  const [matn, setMatn] = useState('')
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  return (
    <form className="yk-f" onSubmit={(e) => {
      e.preventDefault()
      start(async () => {
        const r = await safeCall(() => reytingEtirozi(davr, matn), { ok: false, message: NET_ERR })
        setXato(r.ok ? '' : r.message)
      })
    }}>
      <label>
        <span>Qaysi material yoki ko‘rsatkich bo‘yicha rozi emassiz?</span>
        <textarea rows={4} maxLength={1000} value={matn} onChange={(e) => setMatn(e.target.value)} />
        <small>{`E’tiroz ${oxiri} gacha, bir marta beriladi. Uni ko‘rib chiqish natijasida ball pasaymaydi.`}</small>
      </label>
      {xato && <p className="yk-xato" role="alert">{xato}</p>}
      <button type="submit" className="yk-t is-kich" disabled={pending}>E’tiroz bildirish</button>
    </form>
  )
}
