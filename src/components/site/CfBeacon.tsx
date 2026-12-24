'use client'

import { usePathname } from 'next/navigation'
import Script from 'next/script'

import { CF_BEACON_TOKEN } from '@/config/statistika'

const GUVOHNOMA = /^\/[a-z]{2}\/guvohnoma\//

/** Hujjat (to‘liq yuklangan sahifa) guvohnoma manzilidan ochilganmi: birinchi yuklangan manzil brauzer jurnalidan olinadi */
const shaxsiyHujjat = () => {
  if (typeof window === 'undefined') return false
  const n = performance.getEntriesByType('navigation')[0]
  return !!n && GUVOHNOMA.test(new URL(n.name).pathname)
}

/**
 * Cloudflare Web Analytics hisoblagiçi: cookie va brauzer xotirasini işlatmaydi, IP saqlanmaydi.
 * Faqat production'da va token berilganda qöşiladi (lokal sinovlar statistikaga tuşmasin).
 * Sahifadan sahifaga ötiş (Next.js navigatsiyasi) ham alohida köriş sifatida sanaladi.
 * A’zoning guvohnoma sahifasida va undan boshqa sahifaga o‘tilganda ham yuklanmaydi: aks holda “Orqaga” bosilganda
 * hisoblagich manzildagi shaxsiy kalitni tashqi xizmatga yuborar edi. Bu sahifaga faqat to‘liq yuklash bilan kiriladi.
 */
export function CfBeacon() {
  const yol = usePathname()
  if (GUVOHNOMA.test(yol) || shaxsiyHujjat()) return null
  if (!CF_BEACON_TOKEN || process.env.NODE_ENV !== 'production') return null
  return (
    <Script
      id="cf-beacon"
      strategy="afterInteractive"
      src="https://static.cloudflareinsights.com/beacon.min.js"
      data-cf-beacon={JSON.stringify({ token: CF_BEACON_TOKEN, spa: true })}
    />
  )
}
