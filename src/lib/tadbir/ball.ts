/** Tadbirdagi vazifalar va obro‘ ballari. Server va brauzer ikkalasi ishlatadi. Ball bazada saqlanmaydi, har safar tasdiqlangan davomatdan hisoblanadi */
export const VAZIFA = {
  qatnashchi: { t: 'Qatnashdi', b: 10 },
  yordamchi: { t: 'Yordam berdi', b: 20 },
  volontyor: { t: 'Volontyorlik qildi', b: 25 },
  tashkilotchi: { t: 'Tashkil etdi', b: 35 },
} as const
export type Vazifa = keyof typeof VAZIFA
export const isVazifa = (x: unknown): x is Vazifa => typeof x === 'string' && Object.hasOwn(VAZIFA, x)
/** Chaqirgan do‘sti haqiqatan kelgani uchun; bir tadbirdan ko‘pi bilan DOST_MAX kishi hisobga olinadi */
export const DOST_BALL = 5
export const DOST_MAX = 10

export type Hissa = { qatnashchi: number; yordamchi: number; volontyor: number; tashkilotchi: number; /** kelgan do‘stlari (chegaradan oshgani hisoblanmaydi) */ dost: number }
export const ballOl = (h: Hissa) => (Object.keys(VAZIFA) as Vazifa[]).reduce((s, k) => s + h[k] * VAZIFA[k].b, 0) + h.dost * DOST_BALL
/** “Boraman” deganlarining necha foiziga kelgan. Kamida uchta tadbirdan keyin ko‘rsatiladi: bitta tasodif odamga baho bo‘lmasin */
export const ishonch = (boradi: number, keldi: number) => (boradi >= 3 ? Math.round((keldi / boradi) * 100) : null)

export const KIMGA = {
  hamma: 'Hamma a’zolar',
  talaba: 'Talabalar',
  oquvchi: 'O‘quvchilar',
  ishlaydi: 'Ishlaydigan yoshlar',
  koordinator: 'Yetakchi va koordinatorlar',
  tashkilot: 'Tanlangan tashkilotlar',
} as const
export type Kimga = keyof typeof KIMGA
export const HOLATI = { qoralama: 'Qoralama', ochiq: 'Ro‘yxat ochiq', yopiq: 'Ro‘yxat yopilgan', yakunlandi: 'Yakunlandi', bekor: 'Bekor qilindi' } as const
export const JAVOBI = { taklif: 'Javob bermagan', boradi: 'Boradi', navbat: 'Navbatda', bormaydi: 'Borolmaydi' } as const
