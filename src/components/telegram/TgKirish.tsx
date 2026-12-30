'use client'

import { useRouter } from 'next/navigation'
import Script from 'next/script'
import { useCallback, useRef, useState, useSyncExternalStore } from 'react'

import { NET_ERR, safeCall } from '@/lib/net'

const obuna = () => () => {}
/** Telegram ochgan manzilda shu belgi bo‘ladi: oddiy brauzerda telegram.org’dan hech narsa yuklanmaydi */
const telegramda = () => /tgWebAppData=/.test(window.location.hash)

/** Sahifa haqiqatan Telegram ichida ochilgan: bu obyektni Telegram ilovasining o‘zi qo‘yadi, uni havola orqali yasab bo‘lmaydi */
const ilovada = () => 'TelegramWebviewProxy' in window

type Tg = { WebApp?: { initDataUnsafe?: { user?: { first_name?: string; username?: string } }; initData?: string; ready?: () => void; expand?: () => void; disableVerticalSwipes?: () => void } }

/**
 * Kabinet (a’zoniki ham, yetakchiniki ham) botdagi tugma bilan ochilsa, parol so‘ralmaydi: Telegram imzosi tekshiriladi. Oddiy brauzerda hech narsa qilmaydi.
 * `ochiq` — sessiya bor: baribir tekshiriladi, telefonda Telegram hisobi almashgan bo‘lsa, kabinet ham almashadi. Bunda xato ko‘rsatilmaydi
 */
export function TgKirish({ amal, ochiq = false }: { amal: (init: string) => Promise<{ ok: boolean; message: string }>; ochiq?: boolean }) {
  const router = useRouter()
  const tgda = useSyncExternalStore(obuna, telegramda, () => false)
  const boldi = useRef(false)
  const [holat, setHolat] = useState<{ kutish: boolean; xato: string }>({ kutish: false, xato: '' })
  const [kim, setKim] = useState('')
  const kir = useCallback(async (rozi = false) => {
    const w = (window as unknown as { Telegram?: Tg }).Telegram?.WebApp
    if (!w?.initData || boldi.current) return
    // brauzerda ochilgan havola: birovning kabinetiga bilmay kirib qolmaslik uchun hisob nomi ko‘rsatilib, rozilik so‘raladi
    if (!rozi && !ilovada()) {
      const u = w.initDataUnsafe?.user
      return setKim([u?.first_name, u?.username && `@${u.username}`].filter(Boolean).join(', ') || 'Telegram hisobi')
    }
    setKim('')
    boldi.current = true
    w.ready?.()
    w.expand?.()
    w.disableVerticalSwipes?.() // uzun sahifani surganda oyna yopilib ketmasin
    setHolat({ kutish: !ochiq, xato: '' })
    const r = await safeCall(() => amal(w.initData!), { ok: false, message: NET_ERR })
    setHolat({ kutish: false, xato: r.ok ? '' : r.message })
    // ochiq kabinet rad etilsa ham yangilanadi: server uni yopgan bo‘lishi mumkin (boshqa Telegram hisobi)
    if (r.ok || ochiq) router.refresh()
  }, [router, amal, ochiq])
  if (!tgda) return null
  return (
    <>
      <Script src="https://telegram.org/js/telegram-web-app.js" strategy="afterInteractive" onReady={() => void kir()} />
      {kim && (
        <p className="yk-kut az-izoh" role="status">
          Bu havola <b>{kim}</b> kabinetini ochadi. Bu Sizning hisobingiz bo‘lmasa, davom etmang.{' '}
          <button type="button" className="kbn-kich" onClick={() => void kir(true)}>
            Ha, bu men
          </button>
        </p>
      )}
      {holat.kutish && <p className="yk-kut az-izoh" role="status">Kabinetingiz ochilmoqda…</p>}
      {holat.xato && !ochiq && <p className="yk-xato az-err" role="alert">{holat.xato}</p>}
    </>
  )
}
