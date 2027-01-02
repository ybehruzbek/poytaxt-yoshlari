/**
 * A’zolik bosqichlari va guvohnoma holati — server va brauzer ikkalasi ishlatadi (maxfiy narsa yo‘q).
 * Guvohnoma dizayni: scripts/guvohnoma/shablon.ts
 */
export const DARAJALAR = [
  { v: 'azo', t: 'A’zo', d: 'Saytda ro‘yxatdan o‘tib, Ittifoqqa a’zo bo‘lish istagini bildirgan yoshlarga ariza yuborilishi bilan beriladi.' },
  { v: 'faol', t: 'Faol', d: 'A’zo bo‘lgandan keyin bir yil davomida Ittifoqning kamida 5 ta tadbirida ishtirok etganlarga beriladi.' },
  { v: 'tashabbuskor', t: 'Tashabbuskor', d: 'Kamida bitta g‘oyasi yoki loyihasi amalga oshirilgan faol a’zolarga Kengash tasdig‘i bilan beriladi.' },
  { v: 'peshqadam', t: 'Peshqadam', d: 'Kamida bir yil tashabbuskor sifatida faoliyat yuritgan va yoshlarni birlashtirgan a’zolarga Kengash qarori bilan beriladi.' },
] as const

/** Bosqichga arizani a’zo o‘zi boshlamaydi: Kengash ochadi (bosqich-ruxsat.ts) */
export const BOSQICH_YOPIQ = 'Ariza berish shart emas: bosqich sharti bajarilganda Kengash Sizga arizani ochadi va Telegram orqali xabar beradi.'
export const RAHBARGA_BOSQICH = 'Yetakchi va koordinator guvohnomasi a’zolik bosqichlaridan yuqori turadi, shuning uchun Sizga alohida bosqich berilmaydi va ariza yuborish shart emas.'
/** Bosqich arizasini rad etish sabablari: yetakchi, panel va botdagi ish stolida bir xil. Birinchisi eng ko‘p uchraydigani */
export const BOSQICH_SABABLARI = [
  'A’zo bo‘lgandan keyingi 5 ta tadbir hali to‘lmagan. Tadbirlarda qatnashib, qayta ariza bering',
  'Tadbirlarda qatnashganini tasdiqlovchi dalil yetarli emas',
  'Amalga oshirilgan g‘oya yoki loyiha ko‘rsatilmagan',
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
