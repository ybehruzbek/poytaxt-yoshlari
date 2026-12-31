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
export type Joy = { x: number; y: number; ortada: boolean; fs: number; max: number; rang: string; /** “Hurmatli” so‘zining rangi, bo‘lmasa bayramniki */ kursiv?: string }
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
  /** Panelda qo‘shilgan bayram: yozuv raqami va guruh rasmlari (fayl nomi). Kod bilan qo‘shilganida yo‘q */
  id?: number
  fon?: Partial<Record<Guruh, string>>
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

/** Guruhning rasmi yuklanganmi: usiz yuborilmaydi */
export const tayyormi = (b: Pick<Bayram, 'fon'>, g: Guruh) => !b.fon || !!b.fon[g]

export const JOY: Joy = { x: 540, y: 785, ortada: true, fs: 58, max: 780, rang: '#4c2522', kursiv: '#8a5c17' }
const son = (x: unknown, a: number, b: number) => (typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b ? Math.round(x) : null)
const rangmi = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
/** Brauzerdan kelgan ism joyi: chegaradan chiqsa yoki noto‘g‘ri bo‘lsa — null */
export function joyOl(j: unknown): Joy | null {
  const o = (j ?? {}) as Record<string, unknown>
  const [x, y, fs, max] = [son(o.x, 0, 1080), son(o.y, 60, 1900), son(o.fs, 28, 120), son(o.max, 200, 1080)]
  if (x === null || y === null || fs === null || max === null || typeof o.ortada !== 'boolean' || !rangmi(o.rang) || !rangmi(o.kursiv)) return null
  return { x, y, fs, max, ortada: o.ortada, rang: o.rang, kursiv: o.kursiv }
}

/**
 * Guruhning ahvoli. `jami` botni bloklaganlarsiz; `xato` — urinilgan, lekin yetmagan (qayta yuborsa bo‘ladi);
 * `ketmoqda` — ruxsat berilgan: qolganlarga ham, keyin qo‘shilganlarga ham o‘zi boradi; `reja` — hali kelmagan boshlanish vaqti.
 */
export type GuruhHolati = { v: Guruh; tayyor: boolean; jami: number; yetdi: number; qoldi: number; xato: number; blok: number; ketmoqda: boolean; reja: string | null; kim: string }
export const HOLAT = { yetdi: 'Yetib bordi', navbat: 'Navbatda', xato: 'Yetmadi', blok: 'Botni bloklagan' } as const
export type Holat = keyof typeof HOLAT
export const isHolat = (x: unknown): x is Holat => typeof x === 'string' && Object.hasOwn(HOLAT, x)
