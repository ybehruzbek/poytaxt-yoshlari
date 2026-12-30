/** Telegram tasdig‘i so‘raladigan ariza sahifalari: bot odamni aynan shu sahifaga qaytaradi (server va brauzer) */
export const SHAKLLAR = {
  azo: { yol: '/boglanish/azo-bolish', t: 'A’zolik arizasini ochish' },
  volontyor: { yol: '/faoliyat/volontyorlik', t: 'Volontyorlik arizasini ochish' },
  rahbar: { yol: '/boglanish/yetakchi-guvohnomasi', t: 'Guvohnoma arizasini ochish' },
  murojaat: { yol: '/boglanish/murojaat', t: 'Murojaat shaklini ochish' },
} as const
export type Shakl = keyof typeof SHAKLLAR
export const isShakl = (x: unknown): x is Shakl => typeof x === 'string' && Object.hasOwn(SHAKLLAR, x)
/** Botdagi tugma: kalit manzilning # qismida, serverga va jurnallarga tushmaydi */
export const SHAKL_KALITI = /^#tg=([\w-]{32})$/
