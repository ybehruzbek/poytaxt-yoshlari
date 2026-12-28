'use client'

import Link from 'next/link'
import Script from 'next/script'
import { useRef, useState } from 'react'

import { tgPanelKirish } from '@/lib/boshqaruv/telegram-actions'
import { safeCall } from '@/lib/net'

type WebApp = { initData: string; ready: () => void; expand: () => void }

/** Telegram ichida: imzolangan ma’lumot serverga yuboriladi va panel ochiladi. Brauzerda ochilsa, oddiy kirishga yo‘l ko‘rsatiladi */
export function TgKirish({ yol }: { yol: string }) {
  const [xato, setXato] = useState('')
  const boshlandi = useRef(false)
  const kir = async () => {
    if (boshlandi.current) return
    boshlandi.current = true
    const w = (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp
    if (!w?.initData) return setXato('Bu sahifa Telegram botdagi “Panel” tugmasi orqali ochiladi.')
    w.ready()
    w.expand()
    const r = await safeCall(() => tgPanelKirish(w.initData, yol), { ok: false, message: 'Aloqa uzildi. Oynani yopib, qayta oching.' })
    if (r.ok) window.location.replace(('yol' in r && r.yol) || '/boshqaruv')
    else setXato(r.message)
  }
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" onReady={() => void kir()} onError={() => setXato('Telegram bilan aloqa o‘rnatilmadi. Internetni tekshirib, qayta oching.')} />
      {xato ? (
        <>
          <p className="err" role="alert">
            {xato}
          </p>
          <p className="login__foot">
            <Link href="/boshqaruv/kirish">Parol bilan kirish</Link>
          </p>
        </>
      ) : (
        <p className="login__sub" role="status">
          Panel ochilmoqda…
        </p>
      )}
    </>
  )
}
