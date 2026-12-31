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

/** Rasmga qo‘yiladigan ma’lumotlar: matnda {ism} ko‘rinishida yoziladi, har bir odamniki o‘zi qo‘yiladi */
export const MAYDON = { ism: 'Ismi', ota: 'Otasining ismi', familiya: 'Familiyasi', tashkilot: 'Tashkiloti', raqam: 'Guvohnoma raqami' } as const
export type Maydon = keyof typeof MAYDON
export type Odam = Record<Maydon, string>
export const SHRIFT = { klassik: 'Klassik', zamonaviy: 'Zamonaviy' } as const
export type Shrift = keyof typeof SHRIFT
export const MUROJAAT = '*Hurmatli* {ism} {ota}!'
/**
 * Rasmdagi bitta yozuv. `matn`da {ism} kabi maydonlar odamning ma’lumotiga almashadi, *yulduzcha* ichidagisi qiya va `kursiv` rangida chiqadi.
 * x — chap cheti yoki o‘rtasi, y — yozuv chizig‘i, fs — harf o‘lchami, max — eng katta kenglik (uzuni kichrayadi yoki ikki qatorga bo‘linadi)
 */
export type Yozuv = { matn: string; x: number; y: number; ortada: boolean; fs: number; max: number; rang: string; kursiv: string; shrift: Shrift; /** juda kichrayib ketsa, ikki qatorga bo‘linadi */ ikki: boolean }
export const YOZUV_MAX = 4
export const KIMGA = { hamma: 'Hammaga', ayol: 'Faqat ayollarga', erkak: 'Faqat erkaklarga' } as const
export type Kimga = keyof typeof KIMGA
export const isKimga = (x: unknown): x is Kimga => typeof x === 'string' && Object.hasOwn(KIMGA, x)

export type Bayram = {
  /** Papka nomi va yuborish hisobining kaliti: keyin o‘zgartirilmaydi */
  v: string
  t: string
  /** Yuborish faqat shu kunlarda ochiq (ikkalasi ham kiradi): eski tabrik adashib ketib qolmaydi */
  dan: string
  gacha: string
  /** Rasm ostidagi matn */
  izoh: string
  joy: Record<Guruh, Yozuv[]>
  /** Panelda qo‘shilgan bayram: yozuv raqami va guruh rasmlari (fayl nomi). Kod bilan qo‘shilganida yo‘q */
  id?: number
  fon?: Partial<Record<Guruh, string>>
  /** Kimlarga boradi: guvohnomadagi jinsi bo‘yicha. Yo‘q bo‘lsa — hammaga */
  kimga?: Kimga
}

const YIL = { matn: MUROJAAT, kursiv: '#8a5c17', shrift: 'klassik', ikki: false } as const
export const BAYRAMLAR: readonly Bayram[] = [
  {
    v: 'yangi-yil-2027',
    t: 'Yangi yil, 2027',
    dan: '2026-12-30',
    gacha: '2027-01-05',
    izoh: 'Yangi yilingiz muborak bo‘lsin!\n\nTabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.',
    joy: {
      yetakchilar: [{ ...YIL, x: 390, y: 791, ortada: true, fs: 56, max: 700, rang: '#74132f' }],
      koordinatorlar: [{ ...YIL, x: 540, y: 785, ortada: true, fs: 58, max: 780, rang: '#0f4436' }],
      azolar: [{ ...YIL, x: 81, y: 1037, ortada: false, fs: 58, max: 920, rang: '#a3182d' }],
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

export const YOZUV: Yozuv = { matn: MUROJAAT, x: 540, y: 785, ortada: true, fs: 58, max: 780, rang: '#4c2522', kursiv: '#8a5c17', shrift: 'klassik', ikki: true }
/** Namunada ko‘rinadigan odamlar: qisqa, juda uzun va o‘rtacha ism */
export const NAMUNALAR: readonly Odam[] = [
  { ism: 'Odil', ota: 'Yusupovich', familiya: 'Karimov', tashkilot: 'Toshkent davlat iqtisodiyot universiteti', raqam: '2026-00001' },
  { ism: 'Muhammadyusuf', ota: 'Abdurahmonjon o‘g‘li', familiya: 'Abdurahmonov', tashkilot: 'Muhammad al-Xorazmiy nomidagi Toshkent axborot texnologiyalari universiteti', raqam: '2026-00002' },
  { ism: 'Zuhra', ota: 'Ali qizi', familiya: 'Aliyeva', tashkilot: '110-maktab', raqam: '2026-00003' },
]
const son = (x: unknown, a: number, b: number) => (typeof x === 'number' && Number.isFinite(x) && x >= a && x <= b ? Math.round(x) : null)
const rangmi = (x: unknown): x is string => typeof x === 'string' && /^#[0-9a-f]{6}$/i.test(x)
/** Brauzerdan kelgan yozuv: chegaradan chiqsa, noma’lum maydon yoki noto‘g‘ri rang bo‘lsa — null */
export function yozuvOl(j: unknown): Yozuv | null {
  const o = (j ?? {}) as Record<string, unknown>
  const [x, y, fs, max] = [son(o.x, 0, 1080), son(o.y, 60, 1900), son(o.fs, 20, 140), son(o.max, 200, 1080)]
  const matn = typeof o.matn === 'string' ? o.matn.replace(/\s+/g, ' ').trim() : ''
  if (!matn || matn.length > 120 || [...matn.matchAll(/\{([^{}]*)\}/g)].some((m) => !Object.hasOwn(MAYDON, m[1]))) return null
  if (x === null || y === null || fs === null || max === null || typeof o.ortada !== 'boolean' || typeof o.ikki !== 'boolean' || !rangmi(o.rang) || !rangmi(o.kursiv)) return null
  if (typeof o.shrift !== 'string' || !Object.hasOwn(SHRIFT, o.shrift)) return null
  return { matn, x, y, fs, max, ortada: o.ortada, rang: o.rang, kursiv: o.kursiv, shrift: o.shrift as Shrift, ikki: o.ikki }
}
export function yozuvlarOl(j: unknown): Yozuv[] | null {
  if (!Array.isArray(j) || !j.length || j.length > YOZUV_MAX) return null
  const l = j.map(yozuvOl)
  return l.every((x) => x !== null) ? l : null
}

/** Matnni odamning ma’lumoti bilan to‘ldiradi. Ismi bo‘lmasa, guruhning umumiy nomi yoziladi; bo‘sh qolgan yozuv umuman chiqmaydi */
export function toldir(matn: string, o: Odam, umumiy: string): { t: string; qiya: boolean }[] {
  const ismsiz = /\{ism\}/.test(matn) && !o.ism
  const maydonli = /\{\w+\}/.test(matn)
  let bor = !maydonli
  const t = matn.replace(/\{(\w+)\}/g, (_, k: Maydon) => {
    const v = ismsiz ? (k === 'ism' ? umumiy : '') : (o[k] ?? '')
    if (v) bor = true
    return v
  })
  if (!bor) return []
  return t
    .split('*')
    .map((x, i) => ({ t: x.replace(/\s+/g, ' ').replace(/ ([!?.,])/g, '$1'), qiya: i % 2 === 1 }))
    .filter((x) => x.t.trim())
}

/**
 * Guruhning ahvoli. `jami` botni bloklaganlarsiz; `xato` — urinilgan, lekin yetmagan (qayta yuborsa bo‘ladi);
 * `ketmoqda` — ruxsat berilgan: qolganlarga ham, keyin qo‘shilganlarga ham o‘zi boradi; `reja` — hali kelmagan boshlanish vaqti.
 */
export type GuruhHolati = { v: Guruh; tayyor: boolean; jami: number; yetdi: number; qoldi: number; xato: number; blok: number; ketmoqda: boolean; reja: string | null; kim: string }
export type GuruhKorinish = GuruhHolati & { /** “21-mart, 09:00” */ rejaMatni: string }
/** Jonli kuzatuv: oxirgi yuborilganlar va tezlik. `l` da eng yangisi birinchi */
export type Kuzatuv = {
  vaqt: string
  guruhlar: GuruhKorinish[]
  daqiqa: number
  soat: number
  bugun: number
  /** hozirgi tezlikda qolganiga necha daqiqa ketadi */
  qolgan: number | null
  l: { chat: number; ism: string; raqam: string; guruh: Guruh; holat: Holat; vaqt: string }[]
  soatlar: { s: string; n: number }[]
}
export const HOLAT = { yetdi: 'Yetib bordi', navbat: 'Navbatda', xato: 'Yetmadi', blok: 'Botni bloklagan' } as const
export type Holat = keyof typeof HOLAT
export const isHolat = (x: unknown): x is Holat => typeof x === 'string' && Object.hasOwn(HOLAT, x)
