import { jinsNomi } from '@/lib/shaxs'

import { FUQAROLIK } from './daraja'
import { lavozim } from './lavozim'
import { nuqtali } from './muddat'

/** Yetakchi va koordinator guvohnomasini panelda tuzatish: shakl (oldindan ko‘rish) ham, server ham shu ro‘yxatdan foydalanadi */
export type RahbarMalumot = Record<'lastName' | 'firstName' | 'patronymic' | 'gender' | 'citizenship' | 'place' | 'post' | 'direction' | 'faculty' | 'major' | 'course' | 'appointedAt' | 'certValidUntil', string>
export type RahbarFarqi = { k: keyof RahbarMalumot | 'photo'; t: string; eski: string; yangi: string; karta: boolean }
// oxirgi ustun: guvohnomaning o‘zida yozilganmi
const MAYDON: [keyof RahbarMalumot, string, boolean][] = [
  ['lastName', 'Familiyasi', true], ['firstName', 'Ismi', true], ['patronymic', 'Otasining ismi', true], ['gender', 'Jinsi', false], ['citizenship', 'Fuqaroligi', false],
  ['place', 'Oliy ta’lim tashkiloti', true], ['post', 'Faoliyat turi', true], ['direction', 'Yo‘nalishi', true], ['faculty', 'Fakulteti', true],
  ['major', 'Ta’lim yo‘nalishi', false], ['course', 'Kursi', false], ['appointedAt', 'Saylangan sana', true], ['certValidUntil', 'Amal qilish muddati', true],
]
const NOM: Partial<Record<keyof RahbarMalumot, (v: string) => string>> = { gender: jinsNomi, citizenship: (v) => FUQAROLIK.find((f) => f.v === v)?.t ?? '', post: (v) => lavozim(v).t, appointedAt: nuqtali, certValidUntil: nuqtali }
type Manba = Partial<Record<keyof RahbarMalumot, unknown>>
export const rahbarMalumoti = (o: Manba) => Object.fromEntries(MAYDON.map(([k]) => [k, typeof o[k] === 'string' ? o[k] : ''])) as RahbarMalumot
export const SURAT_FARQI: RahbarFarqi = { k: 'photo', t: 'Guvohnomadagi surat', eski: '', yangi: 'Yangi surat qo‘yildi', karta: true }

export function rahbarFarqlari(eski: Manba, yangi: Manba): RahbarFarqi[] {
  const [e, y] = [rahbarMalumoti(eski), rahbarMalumoti(yangi)]
  const kor = (k: keyof RahbarMalumot, v: string) => (v ? (NOM[k]?.(v) ?? v) : '')
  return MAYDON.filter(([k]) => e[k] !== y[k]).map(([k, t, karta]) => ({ k, t, karta, eski: kor(k, e[k]), yangi: kor(k, y[k]) }))
}

/** Egasiga botda boradigan xabar. `yangiRaqam` — faoliyat turi o‘zgarganda beriladigan raqam (oldindan ko‘rishda hali noma’lum) */
export function rahbarTahrirMatni(l: RahbarFarqi[], raqam: string, yangiRaqam: string, izoh = ''): string {
  return [
    'Guvohnomangizdagi ma’lumotlarda kamchilik bor edi, Kengash ularni to‘g‘riladi.',
    `Nima o‘zgardi:\n${l.map((o) => (o.k === 'photo' ? `• ${o.t} almashtirildi` : `• ${o.t}\n   Edi: ${o.eski || 'ko‘rsatilmagan'}\n   Bo‘ldi: ${o.yangi || 'ko‘rsatilmagan'}`)).join('\n')}`,
    ...(izoh ? [`Izoh: ${izoh}`] : []),
    `${yangiRaqam === raqam ? `Guvohnoma raqamingiz o‘zgarmadi: ${raqam}.` : `Faoliyat turi o‘zgargani uchun guvohnomangizga yangi raqam berildi${yangiRaqam ? `: ${yangiRaqam}` : ''}.`}${l.some((o) => o.karta) ? ' To‘g‘rilangan guvohnomangiz quyida yuboriladi, eskisidan foydalanmang.' : ''}`,
    'Yana xato bo‘lsa, shu yerga yozing.',
  ].join('\n\n')
}
