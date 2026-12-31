/**
 * Bayram tabriknomalari: guruhlar va bayramlar ro‘yxati. Server va brauzer ikkalasi ishlatadi.
 * Yangi bayram qo‘shish tartibi: docs/tabriknoma.md
 */
export const GURUHLAR = [
  { v: 'yetakchilar', t: 'Yoshlar yetakchilari', d: 'Amaldagi guvohnomaga ega yoshlar yetakchilari.', umumiy: 'yoshlar yetakchilari' },
  { v: 'koordinatorlar', t: 'Koordinatorlar', d: 'Fakultet, yo‘nalish va hududiy koordinatorlar.', umumiy: 'koordinatorlar' },
  { v: 'azolar', t: 'A’zolar', d: 'Amaldagi guvohnomaga ega a’zolar. Yetakchi va koordinatorlar bu ro‘yxatga kirmaydi.', umumiy: 'a’zolarimiz' },
] as const
export type Guruh = (typeof GURUHLAR)[number]['v']
export const isGuruh = (x: unknown): x is Guruh => GURUHLAR.some((g) => g.v === x)

/** Murojaat o‘rni: x — chap cheti yoki o‘rtasi, y — yozuv chizig‘i, fs — harf o‘lchami, max — eng katta kenglik */
export type Joy = { x: number; y: number; ortada: boolean; fs: number; max: number; rang: string }
export type Bayram = {
  /** Papka nomi va yuborish hisobining kaliti: keyin o‘zgartirilmaydi */
  v: string
  t: string
  /** Yuborish faqat shu kunlarda ochiq (ikkalasi ham kiradi): eski tabrik adashib ketib qolmaydi */
  dan: string
  gacha: string
  /** Rasm ostidagi matn */
  izoh: string
  /** “Hurmatli” so‘zining rangi */
  kursiv: string
  joy: Record<Guruh, Joy>
}

export const BAYRAMLAR: readonly Bayram[] = [
  {
    v: 'yangi-yil-2027',
    t: 'Yangi yil, 2027',
    dan: '2026-12-30',
    gacha: '2027-01-05',
    izoh: 'Yangi yilingiz muborak bo‘lsin!\n\nTabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.',
    kursiv: '#8a5c17',
    joy: {
      yetakchilar: { x: 390, y: 791, ortada: true, fs: 56, max: 700, rang: '#74132f' },
      koordinatorlar: { x: 540, y: 785, ortada: true, fs: 58, max: 780, rang: '#0f4436' },
      azolar: { x: 81, y: 1037, ortada: false, fs: 58, max: 920, rang: '#a3182d' },
    },
  },
]

/** Suhbatdagi yozuv shu nom bilan boshlanadi: panelda tabrik avtomatik xabarlar orasida yig‘ilib qolmaydi */
export const TABRIK_FAYL = 'Tabriknoma. '

export const bayramTop = (v: unknown): Bayram | undefined => BAYRAMLAR.find((b) => b.v === v)
export const ochiqmi = (b: Pick<Bayram, 'dan' | 'gacha'>, bugun: string) => b.dan <= bugun && bugun <= b.gacha
/** Panelda birinchi ochiladigani: hozir ochiq bo‘lgan, bo‘lmasa eng oxirgi bayram */
export const joriyBayram = (bugun: string): Bayram => BAYRAMLAR.find((b) => ochiqmi(b, bugun)) ?? [...BAYRAMLAR].sort((a, b) => b.dan.localeCompare(a.dan))[0]

export type GuruhHolati = { v: Guruh; jami: number; yetdi: number; qoldi: number; ketmoqda: boolean }
