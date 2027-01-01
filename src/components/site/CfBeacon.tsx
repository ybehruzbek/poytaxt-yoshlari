'use client'

import { usePathname } from 'next/navigation'
import Script from 'next/script'

import { CF_BEACON_TOKEN } from '@/config/statistika'

/** Manzilida shaxsiy kalit yoki guvohnoma kodi bor sahifalar */
const SHAXSIY = /^\/[a-z]{2}\/((guvohnoma|portfolio|tekshiruv)\/|(yetakchi|kabinet|ilova)(\/|$))/

const BELGI = 'gv-shaxsiy'

/** Shu varaqda (tab) guvohnoma sahifasi ochilganmi. Brauzer xotirasi yopiq bo‘lsa — ehtiyot uchun “ha” */
const shaxsiyVaraq = (hozir: boolean) => {
  if (typeof window === 'undefined') return hozir
  try {
    if (hozir) sessionStorage.setItem(BELGI, '1')
    return hozir || sessionStorage.getItem(BELGI) === '1'
  } catch {
    return true
  }
}

/**
 * Cloudflare Web Analytics hisoblagiçi: cookie va brauzer xotirasini işlatmaydi, IP saqlanmaydi.
 * Faqat production'da va token berilganda qöşiladi (lokal sinovlar statistikaga tuşmasin).
 * Sahifadan sahifaga ötiş (Next.js navigatsiyasi) ham alohida köriş sifatida sanaladi.
 * A’zoning guvohnoma, portfolio yoki tekshiruv sahifasi ochilgan varaqda umuman yuklanmaydi: aks holda “Orqaga” bosilganda hisoblagich manzildagi
 * shaxsiy kalitni tashqi xizmatga yuborar edi. Bu sahifaga faqat to‘liq yuklash bilan kiriladi.
 */
export function CfBeacon() {
  const yol = usePathname()
  if (shaxsiyVaraq(SHAXSIY.test(yol))) return null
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
