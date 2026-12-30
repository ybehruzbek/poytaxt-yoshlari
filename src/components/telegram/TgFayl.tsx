'use client'

import { useEffect, useState } from 'react'

import { faylBotga } from '@/app/(frontend)/actions/tg-fayl'
import { NET_ERR, safeCall } from '@/lib/net'

/** Kabinet Telegram ichida ochilganda fayl havolalari: bosilsa, fayl botdagi suhbatga keladi. Oddiy brauzerda hech narsa o‘zgarmaydi */
export function TgFayl() {
  const [xabar, setXabar] = useState('')
  useEffect(() => {
    if (!('TelegramWebviewProxy' in window)) return
    let band = false
    let t = 0
    const bos = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href^="/api/"]')
      if (!a) return
      e.preventDefault()
      if (band) return
      band = true
      window.clearTimeout(t)
      setXabar('Fayl tayyorlanmoqda…')
      void safeCall(() => faylBotga(a.getAttribute('href')!), { ok: false, message: NET_ERR }).then((r) => {
        band = false
        setXabar(r.message)
        t = window.setTimeout(() => setXabar(''), 5000)
      })
    }
    document.addEventListener('click', bos, true)
    return () => {
      document.removeEventListener('click', bos, true)
      window.clearTimeout(t)
    }
  }, [])
  return xabar ? <p className="tg-fayl" role="status">{xabar}</p> : null
}
