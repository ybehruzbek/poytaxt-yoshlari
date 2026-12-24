/**
 * A’zolik bosqichlari va guvohnoma holati — server va brauzer ikkalasi ishlatadi (maxfiy narsa yo‘q).
 * Guvohnoma dizayni: scripts/guvohnoma/shablon.ts
 */
export const DARAJALAR = [
  { v: 'azo', t: 'A’zo', d: 'Saytda ro‘yxatdan o‘tib, Ittifoqqa a’zo bo‘lish istagini bildirgan yoshlarga ariza yuborilishi bilan beriladi.' },
  { v: 'faol', t: 'Faol', d: 'Bir yil davomida Ittifoqning kamida 5 ta tadbirida ishtirok etgan a’zolarga beriladi.' },
  { v: 'tashabbuskor', t: 'Tashabbuskor', d: 'Kamida bitta g‘oyasi yoki loyihasi amalga oshirilgan faol a’zolarga Kengash tasdig‘i bilan beriladi.' },
  { v: 'peshqadam', t: 'Peshqadam', d: 'Kamida bir yil tashabbuskor sifatida faoliyat yuritgan va yoshlarni birlashtirgan a’zolarga Kengash qarori bilan beriladi.' },
] as const

export type Daraja = (typeof DARAJALAR)[number]['v']
export const isDaraja = (x: unknown): x is Daraja => DARAJALAR.some((d) => d.v === x)
export const darajaNomi = (v: unknown) => DARAJALAR.find((d) => d.v === v)?.t ?? DARAJALAR[0].t

export const FUQAROLIK = [
  { v: 'uz', t: 'O‘zbekiston Respublikasi fuqarosi', karta: 'O‘zbekiston / UZB' },
  { v: 'yoq', t: 'Fuqaroligi bo‘lmagan shaxs (O‘zbekistonda muntazam yashaydi)', karta: 'Fuqaroligi yo‘q / XXA' },
] as const
export type Fuqarolik = (typeof FUQAROLIK)[number]['v']

export type Holat = 'kutilmoqda' | 'tasdiqlangan' | 'muddati' | 'bekor'
export const HOLAT: Record<Holat, { t: string; d: string }> = {
  kutilmoqda: { t: 'Tasdiqlanishi kutilmoqda', d: 'Guvohnoma ro‘yxatda mavjud. A’zolik hali tasdiqlanmagan.' },
  tasdiqlangan: { t: 'Haqiqiy', d: 'Guvohnoma ro‘yxatda mavjud va a’zolik tasdiqlangan.' },
  muddati: { t: 'Muddati tugagan', d: 'Guvohnomaning amal qilish muddati tugagan.' },
  bekor: { t: 'Haqiqiy emas', d: 'Guvohnoma bekor qilingan.' },
}

export function guvohnomaHolati(m: { status?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null }, bugun: string): Holat {
  if (m.certRevokedAt || m.status === 'rad') return 'bekor'
  if (m.certValidUntil && m.certValidUntil < bugun) return 'muddati'
  return m.status === 'qabul' ? 'tasdiqlangan' : 'kutilmoqda'
}
