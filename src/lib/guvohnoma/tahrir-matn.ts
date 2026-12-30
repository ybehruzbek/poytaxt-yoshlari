import { otaIsmi } from '@/lib/ism'
import { tekis } from '@/lib/qidir'
import { bandNomi, jinsNomi } from '@/lib/shaxs'

import { FUQAROLIK } from './daraja'
import { nuqtali } from './muddat'

/** Guvohnomadagi ma’lumotni tuzatish: nima o‘zgargani va a’zoga boradigan tushuntirish. Panel ham (oldindan ko‘rish), server ham ishlatadi */
export type TahrirMalumot = { lastName: string; firstName: string; patronymic: string; birthDate: string; gender: string; citizenship: string; band: string; region: string; place: string; email: string }
export type Ozgarish = { k: keyof TahrirMalumot; t: string; eski: string; yangi: string; karta: boolean }

const nomlar: Partial<Record<string, (v: string) => string>> = { birthDate: nuqtali, gender: jinsNomi, citizenship: (v) => FUQAROLIK.find((f) => f.v === v)?.t ?? '', band: bandNomi }
const MAYDON: [keyof TahrirMalumot, string, boolean][] = [
  ['lastName', 'Familiyasi', true], ['firstName', 'Ismi', true], ['patronymic', 'Otasining ismi', true], ['birthDate', 'Tug‘ilgan sanasi', true], ['gender', 'Jinsi', false],
  ['citizenship', 'Fuqaroligi', true], ['band', 'O‘qishi yoki ishi', true], ['region', 'Hududi', false], ['place', 'O‘qish yoki ish joyi', true], ['email', 'Elektron pochtasi', false],
]
type Manba = Partial<Record<keyof TahrirMalumot, string | null>>
export const malumotOl = (m: Manba) => Object.fromEntries(MAYDON.map(([k]) => [k, m[k] ?? ''])) as TahrirMalumot

/** Volontyor yozuvida elektron pochta va fuqarolik saqlanmaydi: ular taqqoslanmaydi */
export const volMalumoti = (v: Manba) => ({ ...malumotOl(v), email: '', citizenship: '' })

/** `karta` — guvohnomaning o‘zida yozilgan ma’lumot: o‘zgarsa, fayllar qayta yuboriladi */
export function ozgarishlar(eski: Manba, yangi: Manba): Ozgarish[] {
  const [e, y] = [malumotOl(eski), malumotOl(yangi)]
  const kor = (k: keyof TahrirMalumot, v: string) => (v ? (nomlar[k]?.(v) ?? v) : '')
  return MAYDON.filter(([k]) => e[k] !== y[k]).map(([k, t, karta]) => ({ k, t, karta, eski: kor(k, e[k]), yangi: kor(k, y[k]) }))
}

export const OZ_FARQI = 'O‘z guvohnomasini yangilamoqda, lekin avvalgisidan farq qiladi:'
/** Qayta ariza ism va sanadan boshqa shaxsiy ma’lumotni ham almashtirsa, xodim ko‘radi. “o‘g‘li / qizi” qo‘shilgani yoki bo‘sh maydon to‘ldirilgani farq emas */
export function shaxsFarqi(eski: Manba, yangi: Manba): string {
  const ota = (m: Manba) => tekis(otaIsmi(m.patronymic ?? '', null).nom).replace(/ (ogli|qizi)$/, '').trim()
  const farq = [ota(eski) && ota(eski) !== ota(yangi) ? 'otasining ismi' : '', eski.gender && eski.gender !== yangi.gender ? 'jinsi' : '', eski.citizenship && eski.citizenship !== yangi.citizenship ? 'fuqaroligi' : ''].filter(Boolean)
  return farq.length ? `${OZ_FARQI} ${farq.join(', ')}.` : ''
}

/** Kim to‘g‘rilagani: Kengash xodimi, a’zoning o‘zi yoki uning so‘rovi bo‘yicha Kengash */
export type Kim = 'kengash' | 'yetakchi' | 'ozi' | 'sorov'
const BOSH: Record<Kim, string> = {
  kengash: 'Guvohnomangizdagi ma’lumotlarda kamchilik bor edi, Kengash ularni to‘g‘riladi.',
  yetakchi: 'Guvohnomangizdagi ma’lumotlarni oliy ta’lim tashkilotingizning yoshlar yetakchisi to‘g‘riladi.',
  ozi: 'Guvohnomangizdagi ma’lumotlar Siz kiritganingizdek yangilandi.',
  sorov: 'Ma’lumotni tuzatish so‘rovingiz qabul qilindi, guvohnomangiz yangilandi.',
}
export function tahrirMatni(l: Ozgarish[], raqam: string, kim: Kim, izoh = '', /** javob kimga borishi */ gap = 'Yana xato bo‘lsa, shu yerga yozing.'): string {
  const qator = (o: Ozgarish) => `• ${o.t}\n   Edi: ${o.eski || 'ko‘rsatilmagan'}\n   Bo‘ldi: ${o.yangi || 'ko‘rsatilmagan'}`
  return [
    BOSH[kim],
    `Nima o‘zgardi:\n${l.map(qator).join('\n')}`,
    ...(izoh ? [`Izoh: ${izoh}`] : []),
    `Guvohnoma raqamingiz o‘zgarmadi: ${raqam}.${l.some((o) => o.karta) ? ' To‘g‘rilangan guvohnomangiz quyida yuboriladi, eskisidan foydalanmang.' : ''}`,
    gap,
  ].join('\n\n')
}
