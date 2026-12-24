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

/**
 * Oddiy a’zolik xodim tasdig‘isiz, ariza yuborilishi bilan haqiqiy hisoblanadi (2026-12-24 qarori).
 * Keyingi bosqichlarni (Faol, Tashabbuskor, Peshqadam) administrator beradi.
 */
export type Holat = 'haqiqiy' | 'muddati' | 'bekor'
export const HOLAT: Record<Holat, { t: string; d: string }> = {
  haqiqiy: { t: 'Haqiqiy', d: 'Guvohnoma O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashining rasmiy sayti (yoshkent.uz) orqali berilgan. Egasining shaxsi shaxsni tasdiqlovchi hujjat bilan solishtiriladi.' },
  muddati: { t: 'Muddati tugagan', d: 'Guvohnomaning amal qilish muddati tugagan.' },
  bekor: { t: 'Haqiqiy emas', d: 'Guvohnoma bekor qilingan.' },
}

export function guvohnomaHolati(m: { status?: string | null; certRevokedAt?: string | null; certValidUntil?: string | null }, bugun: string): Holat {
  if (m.certRevokedAt || m.status === 'rad') return 'bekor'
  return m.certValidUntil && m.certValidUntil < bugun ? 'muddati' : 'haqiqiy'
}
