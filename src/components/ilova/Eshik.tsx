'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'

import { ilovada, ilovaOch } from '@/components/telegram/ilova'

/** Odam hali tanilmagan: Telegram ichida bir zumda taniladi, oddiy brauzerda botga yo‘naltiriladi */
export function Eshik({ bot }: { bot: string }) {
  const router = useRouter()
  const [xato, setXato] = useState('')
  useEffect(() => {
    const t = async () => {
      const r = ilovada() ? await ilovaOch() : null
      if (r?.ok) router.refresh()
      else setXato(r?.message || 'Bu sahifa Telegram botimizda ochiladi.')
    }
    void t()
  }, [router])
  if (!xato) return <div className="il-kut" role="status" aria-label="Ochilmoqda"><i /><i /><i /></div>
  return (
    <div className="il-eshik">
      <h1>{xato}</h1>
      {bot && <a className="il-tug" href={bot}>Botni ochish</a>}
    </div>
  )
}
