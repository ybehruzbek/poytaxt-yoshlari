import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'

/** Zaldagi ekranda QR kod har 30 soniyada almashadi: suratga olib, kelmagan odamga yuborib bo‘lmaydi */
export const KOD_SONIYA = 30
const kodi = (secret: string, id: number, n: number) => createHmac('sha256', secret).update(`zal:${id}:${n}`).digest('base64url').slice(0, 12)
export const zalKodi = (secret: string, id: number, vaqt = Date.now()) => kodi(secret, id, Math.floor(vaqt / 1000 / KOD_SONIYA))
/** Telegram ochilib, “Start” bosilguncha vaqt ketadi: oldingi uchta kod ham o‘tadi (ko‘pi bilan 2 daqiqa) */
export function zalKodiTogri(secret: string, id: number, kod: string, vaqt = Date.now()): boolean {
  if (!/^[\w-]{12}$/.test(kod)) return false
  const n = Math.floor(vaqt / 1000 / KOD_SONIYA)
  return [0, 1, 2, 3].some((i) => timingSafeEqual(Buffer.from(kodi(secret, id, n - i)), Buffer.from(kod)))
}
export const yangiToken = () => randomBytes(12).toString('base64url') // 16 belgi
/** Botni ochadigan havoladagi belgilar: d — do‘st taklifi, k — zaldagi davomat */
export const DOST = /^d_([\w-]{16})$/
export const ZAL = /^k(\d{1,9})_([\w-]{12})$/
/** Shaxsiy QR kod ichida shu yozuv turadi: boshqa QR kod skanerda adashtirmaydi */
export const shaxsiyKod = (token: string) => `YOSHKENT:${token}`
export const shaxsiyOqi = (s: string) => /^YOSHKENT:([\w-]{16})$/.exec(s.trim())?.[1] ?? null
