/**
 * Murojaat va suhbat mavzusi. Dastur uni yozilgan matnga qarab qo‘yadi, xodim bir bosishda o‘zgartira oladi.
 * Tartibi — paneldagi tugmalar tartibi; shikoyat navbatda doim birinchi turadi.
 */
export const MAVZULAR = [
  { v: 'shikoyat', t: 'Shikoyat', tone: 'pink' },
  { v: 'taklif', t: 'Taklif', tone: 'blue' },
  { v: 'azolik', t: 'A’zolik va guvohnoma', tone: 'green' },
  { v: 'surat', t: 'Surat', tone: 'yellow' },
  { v: 'koordinator', t: 'Koordinator', tone: 'orange' },
  { v: 'boshqa', t: 'Boshqa', tone: 'brown' },
] as const
export type Mavzu = (typeof MAVZULAR)[number]['v']
export const isMavzu = (x: unknown): x is Mavzu => MAVZULAR.some((m) => m.v === x)
export const mavzuBelgisi = (v: Mavzu) => MAVZULAR.find((m) => m.v === v)!

const sodda = (s: string) => s.toLowerCase().replace(/['‘’`ʻʼ´]/g, '').replace(/\s+/g, ' ')

// so‘z boshi: `\b` kirill harflarini tanimaydi, shuning uchun oldida harf yo‘qligi tekshiriladi
const B = '(?<!\\p{L})'
const r = (x: string) => new RegExp(x.replace(/~/g, B), 'u')
const QOIDA: [Mavzu, RegExp][] = [
  ['shikoyat', r('shikoyat|шикоят|жалоб')],
  ['koordinator', r('ko?o?rdinat|kardinat|координат|кординат|yetakchi|етакчи|лидер')],
  ['surat', r('~rasm(?!iy)|~surat|~foto|~расм(?!ий)|~сурат|~фото')],
  ['azolik', r('~azo|~аъзо|~аьзо|guvohnoma|гувохнома|гувоҳнома|удостоверен|sertifikat|сертификат|~famil|~фамил|~ism|~исм|~имя|~kod|~код|~parol|~парол|~ariza|~ариза|~заявк|qoshil|ittifoq|itifoq|иттифоқ|иттифок')],
  ['taklif', r('~taklifim|^taklif(?!\\p{L})|~taklif:|~таклиф|~предложен')],
]

/** Matndan mavzu; aniqlab bo‘lmasa — “boshqa”. Matnsiz rasm — surat masalasi */
export function mavzuTop(matn: string, fayl?: string | null): Mavzu {
  const m = sodda(matn).trim()
  if (!m) return fayl === 'rasm' ? 'surat' : 'boshqa'
  return QOIDA.find(([, r]) => r.test(m))?.[0] ?? 'boshqa'
}

const ISTAK = r('~azo\\w* (\\w+ )?(bol|xohl|istay|moqchi)|~azolik\\S* (\\w+ )?(kir|ol|ariza)|qoshilmoqchi|(ittifo|itifo)\\S* (qoshil|kir|azo)|~(аъзо|аьзо|азо)\\S* (бул|бўл|хохл|истай)|~вступить|~стать членом')
/** “A’zo bo‘lmoqchiman” mazmunidagi qisqa murojaat: unga murojaat emas, a’zolik arizasi kerak */
export const azolikIstagi = (matn: string): boolean => matn.length < 400 && ISTAK.test(sodda(matn))
