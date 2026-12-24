/**
 * Yoshlar yetakchisi va koordinatorlar guvohnomasi: lavozimlar va ariza holatlari — server va brauzer ikkalasi ishlatadi.
 * Yetakchi va hududiy koordinatorni Kengash administratori, fakultet va yo‘nalish koordinatorini avval
 * OTT yetakchisi, so‘ng administrator tasdiqlaydi.
 */
export const LAVOZIMLAR = [
  { v: 'yetakchi', t: 'Yoshlar yetakchisi', bosh: 'Yoshlar yetakchisi guvohnomasi', maydon: '', sana: 'Saylangan sana', d: 'Oliy ta’lim tashkilotidagi boshlang‘ich tashkilotning hisobot-saylov yig‘ilishida saylangan yoshlar yetakchisiga beriladi.' },
  { v: 'fakultet', t: 'Fakultet koordinatori', bosh: 'Koordinator guvohnomasi', maydon: 'Fakulteti', sana: 'Tayinlangan sana', d: 'Fakultetda Ittifoq ishini tashkil etuvchi koordinatorga beriladi. Arizani avval oliy ta’lim tashkilotining yoshlar yetakchisi tasdiqlaydi.' },
  { v: 'yonalish', t: 'Yo‘nalish koordinatori', bosh: 'Koordinator guvohnomasi', maydon: 'Yo‘nalishi', sana: 'Tayinlangan sana', d: 'Boshlang‘ich tashkilotda faoliyat yo‘nalishlaridan biriga mas’ul koordinatorga beriladi. Arizani avval oliy ta’lim tashkilotining yoshlar yetakchisi tasdiqlaydi.' },
  { v: 'hududiy', t: 'Hududiy koordinator', bosh: 'Koordinator guvohnomasi', maydon: 'Hududiy guruhi', sana: 'Tayinlangan sana', d: 'Oliy ta’lim tashkilotlarining hududiy guruhini muvofiqlashtiruvchi yoshlar yetakchisiga beriladi.' },
] as const

export type Lavozim = (typeof LAVOZIMLAR)[number]['v']
export const isLavozim = (x: unknown): x is Lavozim => LAVOZIMLAR.some((l) => l.v === x)
export const lavozim = (v: unknown) => LAVOZIMLAR.find((l) => l.v === v) ?? LAVOZIMLAR[0]

/** Arizasini avval OTT yetakchisi ko‘rib chiqadigan lavozimlar */
export const YETAKCHI_KORADI: readonly Lavozim[] = ['fakultet', 'yonalish']

/** Hududiy koordinatorlar instituti: 9 ta hududiy guruh */
export const GURUHLAR = Array.from({ length: 9 }, (_, i) => `${i + 1}-guruh`)
export const FAKULTET_MAX = 60
/** Fakultet nomi botdan yetakchiga ham boradi: nuqta, “/”, “:” va “@” qabul qilinmaydi — havola yozib yuborib bo‘lmaydi */
export const fakultetTogri = (s: string) => s.length >= 3 && s.length <= FAKULTET_MAX && /^[A-Za-z\u00C0-\u024F0-9'`´‘’ʻʼ“”",() -]+$/.test(s) && /[A-Za-z]{2}/.test(s)
