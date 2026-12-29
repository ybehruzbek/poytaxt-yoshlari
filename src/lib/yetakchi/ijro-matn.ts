import type { Appeal, AppealStep } from '@/payload-types'

export type Ijro = NonNullable<Appeal['ijro']>
export const IJRO: Record<Ijro, { t: string; k: string; tone: 'yellow' | 'blue' | 'green' }> = {
  yetakchida: { t: 'Yetakchi ishlamoqda', k: 'Ishlanmoqda', tone: 'yellow' },
  natija: { t: 'Natija Kengash qarorini kutmoqda', k: 'Natija yuborilgan', tone: 'blue' },
  qabul: { t: 'Natija qabul qilingan', k: 'Yakunlangan', tone: 'green' },
}
export const NATIJA = { hal: 'Ijobiy hal qilindi', qisman: 'Qisman hal qilindi', yoq: 'Hal qilib bo‘lmadi, sababi tushuntirildi' } as const
export type Natija = keyof typeof NATIJA
export const isNatija = (x: unknown): x is Natija => typeof x === 'string' && Object.hasOwn(NATIJA, x)

export const TOMON: Record<AppealStep['side'], string> = { kengash: 'Hududiy Kengash', yetakchi: 'Yoshlar yetakchisi', murojaatchi: 'Murojaatchi' }
export const QADAM: Record<AppealStep['kind'], string> = {
  yonaltirildi: 'Yetakchiga yo‘naltirildi',
  xabar: 'Yozishma',
  izoh: 'Izoh',
  natija: 'Natija yuborildi',
  qayta: 'Qayta ishlashga qaytarildi',
  qaytardi: 'Kengashga qaytarildi',
  olindi: 'Kengash o‘ziga oldi',
  qabul: 'Natija qabul qilindi, murojaat yopildi',
}
/** Ekranga: qadamning ko‘rinadigan qismi */
export type Qadam = { id: number; tomon: AppealStep['side']; tur: AppealStep['kind']; kim: string; matn: string; vaqt: string; fayl: string; rasm: boolean; xato: boolean }
export const NATIJA_MIN = 30
export const IJRO_MATN = 3000
