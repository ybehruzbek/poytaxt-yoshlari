'use client'

import { useRouter } from 'next/navigation'
import { useState, useTransition } from 'react'

import { yetakchiParolQoy } from '@/app/(frontend)/actions/yetakchi'
import { NET_ERR, safeCall } from '@/lib/net'

/** Yetakchi kabinet parolini o‘zi qo‘yadi. Parol Kengash administratoriga ko‘rinishi ochiq aytiladi. */
export function ParolQoyish({ login, birinchi, joriyKerak }: { login: string; birinchi: boolean; joriyKerak: boolean }) {
  const router = useRouter()
  const [xabar, setXabar] = useState<{ t: string; ok: boolean } | null>(null)
  const [pending, start] = useTransition()
  return (
    <form
      className="kb-parol"
      onSubmit={(e) => {
        e.preventDefault()
        const f = e.currentTarget
        const fd = new FormData(f)
        start(async () => {
          const r = await safeCall(() => yetakchiParolQoy(String(fd.get('yangi') ?? ''), String(fd.get('joriy') ?? '')), { ok: false, message: NET_ERR })
          setXabar({ t: r.message, ok: r.ok })
          if (!r.ok) return
          f.reset()
          router.refresh()
        })
      }}
    >
      <h2>{birinchi ? 'O‘zingizga qulay parol qo‘ying' : 'Parolni almashtirish'}</h2>
      <p>Kamida 8 ta harf yoki raqam. Tug‘ilgan sana va telefon raqamini yozmang: ularni boshqalar ham biladi.</p>
      <p>
        <b>Parolni Kengash administratori ko‘ra oladi.</b> Shu sababli pochta, Telegram yoki bank parolingizni bu yerda ishlatmang.
      </p>
      <input type="text" name="username" value={login} readOnly autoComplete="username" className="az-hp" tabIndex={-1} aria-hidden="true" />
      {joriyKerak && (
        <label className="az-field">
          <span>Joriy parol</span>
          <input name="joriy" type="password" autoComplete="current-password" maxLength={60} required />
        </label>
      )}
      <div className="kb-parol-q">
        <label className="az-field">
          <span>Yangi parol</span>
          <input name="yangi" type="text" autoComplete="new-password" autoCapitalize="none" spellCheck={false} maxLength={40} required />
        </label>
        <button type="submit" className="kb-t is-ha" disabled={pending}>
          {pending ? 'Saqlanmoqda…' : 'Saqlash'}
        </button>
      </div>
      {xabar && (
        <p className={xabar.ok ? 'kb-xabar' : 'kb-xabar is-xato'} role="status">
          {xabar.t}
        </p>
      )}
    </form>
  )
}
