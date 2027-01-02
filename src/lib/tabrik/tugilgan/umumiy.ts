/** Tug‘ilgan kun tabriknomasi: toifalar, fasllar va sana hisobi. Server va brauzer ikkalasi ishlatadi. */
export const TOIFALAR = [
  { v: 'yetakchi', t: 'Yoshlar yetakchilari' },
  { v: 'fakultet', t: 'Fakultet koordinatorlari' },
  { v: 'koordinator', t: 'Koordinatorlar' },
  { v: 'azo', t: 'A’zolar' },
] as const
export type Toifa = (typeof TOIFALAR)[number]['v']
export const isToifa = (x: unknown): x is Toifa => TOIFALAR.some((t) => t.v === x)
export const FASLLAR = ['bahor', 'yoz', 'kuz', 'qish'] as const
export type Fasl = (typeof FASLLAR)[number]
export const isFasl = (x: unknown): x is Fasl => FASLLAR.includes(x as Fasl)
export type TJins = 'erkak' | 'ayol'
export const isTJins = (x: unknown): x is TJins => x === 'erkak' || x === 'ayol'

export const OYLAR = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr'] as const
const HAFTA = ['yakshanba', 'dushanba', 'seshanba', 'chorshanba', 'payshanba', 'juma', 'shanba'] as const

/** Tabriklash shu kundan boshlangan: 2027-yil 1-yanvarda tug‘ilganlar ham oladi */
export const BOSHI = '2027-01-01'
/** Server ishlamay qolsa yoki yuborish kechroq yoqilsa, shuncha kun orqadagilar ham tabriklanadi */
export const ORQAGA = 5
/** Toshkent vaqti bilan: erta tongda va kechasi xabar bormaydi */
export const SOAT_DAN = 9
export const SOAT_GACHA = 21

const KUN = 86_400_000
export const kunQosh = (sana: string, n: number) => new Date(Date.parse(sana) + n * KUN).toISOString().slice(0, 10)
const kabisa = (yil: number) => (yil % 4 === 0 && yil % 100 !== 0) || yil % 400 === 0
/** Shu kuni tabriklanadiganlarning tug‘ilgan oy va kuni. 29-fevralda tug‘ilganlar oddiy yilda 28-fevralda tabriklanadi */
export const oyKunlari = (sana: string): string[] => (sana.slice(5) === '02-28' && !kabisa(Number(sana.slice(0, 4))) ? ['02-28', '02-29'] : [sana.slice(5)])
/** Hozir tabriklanadigan kunlar, eskisi birinchi */
export function oyna(bugun: string): string[] {
  const l: string[] = []
  for (let n = ORQAGA; n >= 0; n--) {
    const s = kunQosh(bugun, -n)
    if (s >= BOSHI) l.push(s)
  }
  return l
}
export const faslOl = (sana: string): Fasl => (['qish', 'bahor', 'yoz', 'kuz'] as const)[Math.floor((Number(sana.slice(5, 7)) % 12) / 3)]
/** Shu yili necha yoshga to‘lgani */
export const nechaYosh = (tug: string, sana: string) => Number(sana.slice(0, 4)) - Number(tug.slice(0, 4))
/** Shu yildagi tug‘ilgan kunning hafta kuni (29-fevral yo‘q yilda — tabriklanadigan kunniki) */
export function haftaKuni(tug: string, sana: string): string {
  const d = new Date(`${sana.slice(0, 4)}${tug.slice(4)}T00:00:00Z`)
  return HAFTA[(Number.isNaN(d.getTime()) || d.toISOString().slice(5, 10) !== tug.slice(5) ? new Date(`${sana}T00:00:00Z`) : d).getUTCDay()]
}
export const kunOy = (sana: string) => `${Number(sana.slice(8, 10))}-${OYLAR[Number(sana.slice(5, 7)) - 1]}`

export const toifaOl = (post: unknown): Toifa => (post === 'yetakchi' || post === 'fakultet' ? post : 'koordinator')
/** Jinsi ko‘rsatilmagan bo‘lsa, otasining ismidan aniqlanadi */
export const jinsOl = (jins: unknown, ota: unknown): TJins => (isTJins(jins) ? jins : /(qizi|vna|kizi)\s*$/i.test(String(ota ?? '')) ? 'ayol' : 'erkak')

const STORI = 'Tabriknomani Instagram Stories’ga joylab, @yoshlar.uzb sahifamizni belgilashingiz mumkin.'
/** Rasm ostidagi matn: kun o‘tib ketgan bo‘lsa, shunga mos */
export const izohOl = (sana: string, bugun: string) =>
  `${sana === bugun ? 'Tug‘ilgan kuningiz muborak bo‘lsin!' : sana === kunQosh(bugun, -1) ? 'Kechagi tug‘ilgan kuningiz muborak bo‘lsin!' : `${kunOy(sana)} – tug‘ilgan kuningiz muborak bo‘lsin!`}\n\n${STORI}`
