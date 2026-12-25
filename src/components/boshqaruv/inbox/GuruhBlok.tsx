'use client'

import { useRouter } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'

import { guruhUlash } from '@/lib/boshqaruv/volontyor-actions'

import { Icon } from '../Icon'

/** Volontyorlarning yopiq Telegram guruhi: holati va ulash bosqichlari */
export function GuruhBlok({ guruh, isAdmin }: { guruh: { nom: string; tayyor: boolean } | null; isAdmin: boolean }) {
  const router = useRouter()
  const [ulash, setUlash] = useState<{ url: string; kod: string } | null>(null)
  const [xato, setXato] = useState('')
  const [pending, start] = useTransition()
  const holat = `${guruh?.nom ?? ''}:${guruh?.tayyor ?? ''}`
  const [oldingi, setOldingi] = useState(holat)
  // guruh ulangach, ko‘rsatma o‘zi yopiladi
  if (holat !== oldingi) {
    setOldingi(holat)
    if (guruh?.tayyor) setUlash(null)
  }
  useEffect(() => {
    if (!ulash) return
    const t = setInterval(() => router.refresh(), 5000)
    return () => clearInterval(t)
  }, [ulash, router])

  const boshla = () =>
    start(async () => {
      setXato('')
      const r = await guruhUlash().catch(() => ({ ok: false as const, message: 'Aloqa uzildi. Qayta urinib ko‘ring.' }))
      if (r.ok) setUlash({ url: r.url, kod: r.kod })
      else setXato(r.message)
    })

  return (
    <div className="guruh">
      <div className="guruh__bosh">
        <Icon name="users" size={20} />
        <div>
          <b>{guruh ? guruh.nom : 'Volontyorlar guruhi'}</b>
          <span className={`pill t-${guruh?.tayyor ? 'green' : 'orange'}`}>{guruh?.tayyor ? 'Ulangan' : guruh ? 'Botga huquq berilmagan' : 'Ulanmagan'}</span>
        </div>
        {isAdmin && !ulash && (
          <button type="button" className="btn btn-ghost btn-sm" disabled={pending} onClick={boshla}>
            {guruh ? 'Almashtirish' : 'Guruhni ulash'}
          </button>
        )}
      </div>
      {guruh && !guruh.tayyor && <p>Telegramda botni guruh administratori qiling va “Foydalanuvchilarni taklif qilish” huquqini bering.</p>}
      {xato && <p role="alert">{xato}</p>}
      {ulash && (
        <>
          <ol>
            <li>Telegramda yangi yopiq guruh oching.</li>
            <li>
              <a className="btn btn-primary btn-sm" href={ulash.url} target="_blank" rel="noopener noreferrer">
                Botni guruhga qo‘shish
              </a>
            </li>
            <li>Ochilgan ro‘yxatdan shu guruhni tanlang va botni administrator qilib tasdiqlang.</li>
          </ol>
          <p>
            Ulanmasa, guruhga shu buyruqni yozing: <code>/ulash {ulash.kod}</code>. Kod bir soat amal qiladi.
          </p>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setUlash(null)}>
            Yopish
          </button>
        </>
      )}
    </div>
  )
}
