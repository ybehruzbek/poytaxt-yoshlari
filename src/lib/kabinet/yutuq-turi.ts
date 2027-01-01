/** Shaxsiy kabinetdagi yutuqlar, ko‘nikmalar, tillar va tajriba: turlari va holati. Server ham, brauzer ham ishlatadi */
export const YUTUQ_TURI = [
  { v: 'tanlov', t: 'Olimpiada va tanlov' },
  { v: 'loyiha', t: 'Loyiha va tashabbus' },
  { v: 'sport', t: 'Sport' },
  { v: 'talim', t: 'Ta’lim va kurs' },
  { v: 'ilmiy', t: 'Ilmiy ish' },
  { v: 'mukofot', t: 'Mukofot va stipendiya' },
  { v: 'konikma', t: 'Ko‘nikma' },
  { v: 'til', t: 'Til' },
  { v: 'tajriba', t: 'Ish va amaliyot tajribasi' },
] as const
export type YutuqTuri = (typeof YUTUQ_TURI)[number]['v']
export const isYutuqTuri = (x: unknown): x is YutuqTuri => YUTUQ_TURI.some((y) => y.v === x)
export const yutuqTuriNomi = (v: unknown) => YUTUQ_TURI.find((y) => y.v === v)?.t ?? ''

export const YUTUQ_GURUHI = [
  { v: 'yutuq', t: 'Yutuqlar' },
  { v: 'konikma', t: 'Ko‘nikmalar' },
  { v: 'til', t: 'Tillar' },
  { v: 'tajriba', t: 'Tajriba' },
] as const
export type YutuqGuruhi = (typeof YUTUQ_GURUHI)[number]['v']
export const yutuqGuruhi = (kind: string): YutuqGuruhi => (kind === 'konikma' || kind === 'til' || kind === 'tajriba' ? kind : 'yutuq')

/** “ozi” — odam o‘zi kiritgan, tasdiq talab qilinmaydi. “qabul” va “rad” — 2027-01-02 gacha Kengash ko‘rib chiqqanlari */
export const YUTUQ_HOLATI = { yangi: { t: 'O‘zi kiritgan', c: 'kul' }, qabul: { t: 'Tasdiqlangan', c: 'yashil' }, rad: { t: 'Tasdiqlanmadi', c: 'qizil' }, ozi: { t: 'O‘zi kiritgan', c: 'kul' } } as const
export type YutuqHolati = keyof typeof YUTUQ_HOLATI
export const YUTUQ_MAX = 60

export const TILLAR = ['Ingliz tili', 'Rus tili', 'O‘zbek tili', 'Qoraqalpoq tili', 'Nemis tili', 'Fransuz tili', 'Ispan tili', 'Koreys tili', 'Xitoy tili', 'Yapon tili', 'Turk tili', 'Arab tili', 'Fors tili', 'Tojik tili', 'Qozoq tili', 'Qirg‘iz tili', 'Turkman tili'] as const
export const TIL_DARAJASI = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'Ona tili'] as const

const OY = /^(20\d\d|19[89]\d)-(0[1-9]|1[0-2])$/
export const oyTogri = (s: string) => OY.test(s)
const oy = (s: string) => `${s.slice(5)}.${s.slice(0, 4)}`

type Y = { kind: string; year: number; from?: string | null; to?: string | null }
/** Yutuq ostidagi qator: turi va yili, tajribada muddati */
export function yutuqIzohi(y: Y): string {
  if (y.kind === 'tajriba') return y.from ? `${oy(y.from)} – ${y.to ? oy(y.to) : 'hozirgacha'}` : yutuqTuriNomi(y.kind)
  return y.kind === 'konikma' || y.kind === 'til' ? yutuqTuriNomi(y.kind) : `${yutuqTuriNomi(y.kind)}, ${y.year}-yil`
}

/** Dalil havolasi: faqat ochiq https manzil. Server uni ochmaydi, xodim o‘zi ko‘radi */
export function havolaTozala(s: string): string | null {
  if (!s || s.length > 300) return null
  try {
    const u = new URL(/^[a-z]+:/i.test(s) ? s : `https://${s}`)
    if (u.protocol !== 'https:' || u.username || u.password || u.port || !/^([a-z0-9-]+\.)+[a-z][a-z0-9-]+$/i.test(u.hostname)) return null
    return u.href.length > 300 ? null : u.href
  } catch {
    return null
  }
}

/** Panelda tanlanadigan rad sabablari; odamga shu matn boradi */
export const RAD_SABABI = [
  { v: 'xira', t: 'Hujjat aniq ko‘rinmayapti' },
  { v: 'mos', t: 'Hujjat yozilgan ma’lumotga mos kelmayapti' },
  { v: 'ism', t: 'Hujjatdagi ism kabinet egasining ismiga mos kelmayapti' },
  { v: 'havola', t: 'Havola ochilmayapti' },
  { v: 'haqiqiy', t: 'Hujjatning haqiqiyligini tasdiqlab bo‘lmadi' },
] as const

/** QR orqali ochiladigan sahifada nima ko‘rinishi. Telefon raqami va tug‘ilgan sana tanlovda yo‘q: ular hech qachon chiqmaydi */
export const KORINISH = [
  { v: 'surat', t: 'Suratim', on: false },
  { v: 'joy', t: 'O‘qish yoki ish joyim', on: false },
  { v: 'guvohnoma', t: 'Guvohnomalarim', on: true },
  { v: 'yutuq', t: 'Yutuqlarim', on: true },
  { v: 'konikma', t: 'Ko‘nikmalarim', on: true },
  { v: 'til', t: 'Tillar', on: true },
  { v: 'tajriba', t: 'Tajribam', on: true },
  { v: 'soat', t: 'Tadbirlar va volontyorlik soatlari', on: true },
  { v: 'ozi', t: 'O‘zim kiritgan, Kengash tasdiqlamagan ma’lumotlar ham', on: false },
] as const
export type Korinish = (typeof KORINISH)[number]['v']
export const korinishOqi = (s: string | null | undefined): Korinish[] => (s == null ? KORINISH.filter((k) => k.on) : KORINISH.filter((k) => s.split(',').includes(k.v))).map((k) => k.v)
