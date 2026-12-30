import { type Ilova, ilovaKirish } from '@/app/(frontend)/actions/ilova'
import { NET_ERR, safeCall } from '@/lib/net'
import { TIL_EVENT } from '@/lib/til/til'

type WebApp = {
  initData?: string
  initDataUnsafe?: { user?: { first_name?: string; username?: string } }
  ready?: () => void
  expand?: () => void
  disableVerticalSwipes?: () => void
  requestContact?: (javob: (berdi: boolean) => void) => void
}
/** Sahifa haqiqatan Telegram ichida ochilgan: bu obyektni Telegram ilovasining o‘zi qo‘yadi, uni havola orqali yasab bo‘lmaydi */
export const ilovada = () => typeof window !== 'undefined' && 'TelegramWebviewProxy' in window
/** Telegram ochgan manzilda shu belgi bo‘ladi */
export const imzoli = () => typeof window !== 'undefined' && /tgWebAppData=/.test(window.location.hash)

let yuklash: Promise<WebApp | null> | null = null
/** Telegram kutubxonasi faqat kerak bo‘lganda yuklanadi: oddiy brauzerda telegram.org’ga so‘rov ketmaydi */
export const webApp = (): Promise<WebApp | null> =>
  (yuklash ??= new Promise((r) => {
    const ol = () => (window as unknown as { Telegram?: { WebApp?: WebApp } }).Telegram?.WebApp ?? null
    if (ol()) return r(ol())
    const s = document.createElement('script')
    s.src = 'https://telegram.org/js/telegram-web-app.js'
    s.onload = () => r(ol())
    s.onerror = () => r(null)
    document.head.append(s)
  }))

let kirish: Promise<Ilova | null> | null = null
/** Imzo bir marta ishlaydi, shuning uchun sahifadagi hamma qism bitta natijani kutadi. Imzo yo‘q bo‘lsa (ichki sahifaga o‘tilgan) — null */
export const ilovaOch = (): Promise<Ilova | null> =>
  (kirish ??= (async () => {
    if (!imzoli()) return null
    const w = await webApp()
    if (!w?.initData) return null
    w.ready?.()
    w.expand?.()
    w.disableVerticalSwipes?.() // uzun sahifani surganda oyna yopilib ketmasin
    const r = await safeCall(() => ilovaKirish(w.initData!), { ok: false, kabinet: false, yetakchi: false, message: NET_ERR })
    if (!r.ok && r.message === NET_ERR) kirish = null // aloqa uzilgan: keyingi chaqiriqda qayta uriniladi
    window.dispatchEvent(new Event(TIL_EVENT)) // tili botda tanlangan bo‘lishi mumkin
    return r
  })())
