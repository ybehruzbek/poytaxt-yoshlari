/**
 * Avtomatik ulaniş: sayt serveri işlayotganda har N daqiqada “Poytaxt yoşlari” kanalining sönggi
 * postlarini tekşiradi va yangilarini saytga yangilik sifatida qöşadi (instrumentation.ts dan işga tuşadi).
 */
import { getPayload } from 'payload'

import config from '@/payload.config'

import { sendDue } from './post'
import { expireEvents, syncLatest } from './sync'

let running = false

export function startTgSync(minutes: number) {
  const tick = async () => {
    if (running) return
    running = true
    try {
      const payload = await getPayload({ config })
      const r = await syncLatest(payload)
      const expired = await expireEvents(payload)
      if (expired) payload.logger.info(`[telegram] ${expired} ta o‘tgan tadbir e’lonlarga o‘tkazildi`)
      if (r.created || expired) {
        // keş alohida yangilanmaydi: revalidatePath söröv taşqarisida (taymerda) işlamaydi va xato beradi;
        // sahifalar `revalidate = 60` bilan bir daqiqa içida yangi holatni körsatadi
        payload.logger.info(`[telegram] ${r.created} ta yangi post saytga qo‘shildi`)
      }
    } catch (err) {
      console.error('[telegram] ulanishda xato:', (err as Error).message)
    } finally {
      running = false
    }
  }
  setTimeout(tick, 60_000) // server işga tuşgaç 1 daqiqadan keyin
  setInterval(tick, minutes * 60_000)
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
