'use client'

import { useRouter } from 'next/navigation'
import { useTransition } from 'react'

import { anketaSora } from '@/lib/boshqaruv/anketa-actions'

import { xato } from '../amal'
import { xabar } from '../Xabar'

/** A’zoga anketani to‘ldirish yoki yangilash haqida xabar yuborish */
export function Sora({ id, yangilash }: { id: number; yangilash: boolean }) {
  const router = useRouter()
  const [pending, start] = useTransition()
  return (
    <button
      type="button"
      className="btn btn-ghost btn-sm"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const r = await anketaSora(id).catch(xato)
          xabar(r.message, !r.ok)
          if (r.ok) router.refresh()
        })
      }
    >
      {pending ? 'Yuborilmoqda…' : yangilash ? 'Yangilashni so‘rash' : 'Anketa so‘rash'}
    </button>
  )
}
