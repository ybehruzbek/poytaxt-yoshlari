'use client'

import { useRouter } from 'next/navigation'
import Script from 'next/script'
import { useCallback, useRef, useState, useSyncExternalStore } from 'react'

import { yetakchiTelegram } from '@/app/(frontend)/actions/yetakchi'
import { NET_ERR, safeCall } from '@/lib/net'

const obuna = () => () => {}
/** Telegram ochgan manzilda shu belgi bo‘ladi: oddiy brauzerda telegram.org’dan hech narsa yuklanmaydi */
const telegramda = () => /tgWebAppData=/.test(window.location.hash)

type Tg = { WebApp?: { initData?: string; ready?: () => void; expand?: () => void } }

/** Kabinet botdagi tugma bilan ochilsa, parol so‘ralmaydi: Telegram imzosi tekshiriladi. Oddiy brauzerda hech narsa qilmaydi */
export function TgKirish() {
  const router = useRouter()
  const tgda = useSyncExternalStore(obuna, telegramda, () => false)
  const boldi = useRef(false)
  const [holat, setHolat] = useState<{ kutish: boolean; xato: string }>({ kutish: false, xato: '' })
  const kir = useCallback(async () => {
    const w = (window as unknown as { Telegram?: Tg }).Telegram?.WebApp
    if (!w?.initData || boldi.current) return
    boldi.current = true
    w.ready?.()
    w.expand?.()
    setHolat({ kutish: true, xato: '' })
    const r = await safeCall(() => yetakchiTelegram(w.initData!), { ok: false, message: NET_ERR })
    if (r.ok) router.refresh()
    else setHolat({ kutish: false, xato: r.message })
  }, [router])
  if (!tgda) return null
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onReady={() => void kir()} />
      {holat.kutish && <p className="yk-kut" role="status">Kabinetingiz ochilmoqda…</p>}
      {holat.xato && <p className="yk-xato" role="alert">{holat.xato}</p>}
    </>
  )
}
