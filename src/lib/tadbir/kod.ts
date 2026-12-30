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
/**
 * Shaxsiy QR kod: belgi va server imzosi. Do‘st taklifi havolasida ham shu belgi turadi, lekin imzosiz: havolani olgan odam undan
 * chaqirgan odamning kirish kodini yasay olmaydi.
 */
const kirishImzosi = (token: string) => {
  const kalit = process.env.PAYLOAD_SECRET
  if (!kalit) throw new Error('kirish kodi kaliti yo‘q')
  return createHmac('sha256', kalit).update(`tadbir-kirish:${token}`).digest('base64url').slice(0, 22)
}
export const shaxsiyKod = (token: string) => `YOSHKENT:${token}.${kirishImzosi(token)}`
export function shaxsiyOqi(s: string): string | null {
  const x = /^YOSHKENT:([\w-]{16})\.([\w-]{22})$/.exec(s.trim())
  return x && timingSafeEqual(Buffer.from(kirishImzosi(x[1])), Buffer.from(x[2])) ? x[1] : null
}
