/**
 * Server ichidagi taymerlar (instrumentation.ts dan ishga tushadi). Telegramdan saytga hech narsa olinmaydi.
 */
import { getPayload } from 'payload'

import config from '@/payload.config'

import { sendDue } from './post'
import { expireEvents } from './sync'

let expiring = false

/** Sanasi o'tgan tadbirlar har 15 daqiqada e'lonlarga o'tkaziladi (faqat sayt bazasi, Telegramga murojaat yo'q) */
export function startExpireEvents() {
  const tick = async () => {
    if (expiring) return
    expiring = true
    try {
      const payload = await getPayload({ config })
      const n = await expireEvents(payload)
      if (n) payload.logger.info(`[tadbirlar] ${n} ta o‘tgan tadbir e’lonlarga o‘tkazildi`)
    } catch (err) {
      console.error('[tadbirlar] xato:', (err as Error).message)
    } finally {
      expiring = false
    }
  }
  setTimeout(tick, 60_000)
  setInterval(tick, 15 * 60_000)
}

let posting = false

/** Sayt → kanal: sanasi kelgan, hali yuborilmagan yangiliklar har 2 daqiqada tekshiriladi */
export function startTgPost() {
  const tick = async () => {
    if (posting) return
    posting = true
    try {
      const payload = await getPayload({ config })
      const n = await sendDue(payload)
      if (n) payload.logger.info(`[telegram] ${n} ta yangilik kanalga yuborildi`)
    } catch (err) {
      console.error('[telegram] kanalga yuborishda xato:', (err as Error).message)
    } finally {
      posting = false
    }
  }
  setTimeout(tick, 90_000)
  setInterval(tick, 2 * 60_000)
}
