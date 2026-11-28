/**
 * Server ishga tushganda: “Poytaxt yoshlari” Telegram kanali bilan avtomatik ulanish.
 * 1) Kanal → sayt: production'da sukut bo'yicha yoqiq (har 15 daqiqada); TG_SYNC_MINUTES=0 — o'chirish.
 * 2) Sayt → kanal: vaqti kelgan (sanasi kelajakka qo'yilgan) yangiliklarni har 2 daqiqada yuborish — TG_BOT_TOKEN bo'lsa;
 *    TG_POST=0 — o'chirish (avtomatik yuborish to'xtaydi, admin paneldagi qo'lda yuborish ham).
 * Ishlab chiqishda faqat TG_SYNC=1 bo'lsa ishlaydi.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  if (process.env.NODE_ENV !== 'production' && process.env.TG_SYNC !== '1') return
  const { startTgPost, startTgSync } = await import('./lib/tg/auto')
  if (process.env.TG_POST !== '0' && process.env.TG_BOT_TOKEN?.trim()) startTgPost()
  const minutes = Number(process.env.TG_SYNC_MINUTES ?? 15)
  if (minutes >= 1) startTgSync(minutes)
}
