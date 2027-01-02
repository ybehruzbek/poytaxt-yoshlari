import { TUMANLAR } from '@/config/tumanlar'

/** Tug‘ilgan joyi: viloyat va tuman (shahar) ro‘yxatdan tanlanadi, Toshkent shahrida tuman so‘ralmaydi, chet elda tug‘ilganlar davlat nomini yozadi. Brauzerda ham, serverda ham ishlatiladi */
export const XORIJ = 'Xorijiy davlat'
/** Bu hududda tuman tanlanmaydi */
export const TUMANSIZ = 'Toshkent shahri'
export const TUG_HUDUDLAR = [TUMANSIZ, ...Object.keys(TUMANLAR).filter((x) => x !== TUMANSIZ), XORIJ]
export const DAVLAT_MAX = 60
export const davlatTogri = (s: string) => s.length >= 3 && s.length <= DAVLAT_MAX && /^[A-Za-z][A-Za-z‘’ .-]*$/.test(s)
export type TugJoy = { birthRegion: string; birthDistrict: string }

export function tugJoyOqi(hudud: string, tuman: string): TugJoy | { xato: string } {
  if (!TUG_HUDUDLAR.includes(hudud)) return { xato: 'Tug‘ilgan hududingizni tanlang.' }
  if (hudud === TUMANSIZ) return { birthRegion: hudud, birthDistrict: '' }
  if (hudud === XORIJ) return davlatTogri(tuman) ? { birthRegion: hudud, birthDistrict: tuman } : { xato: 'Tug‘ilgan davlatingiz nomini lotin yozuvida yozing.' }
  return TUMANLAR[hudud].includes(tuman) ? { birthRegion: hudud, birthDistrict: tuman } : { xato: 'Tug‘ilgan tuman yoki shahringizni tanlang.' }
}
/** “Farg‘ona viloyati, Quva tumani” yoki “Qozog‘iston” */
export const tugJoyMatni = (o?: { birthRegion?: string | null; birthDistrict?: string | null } | null) =>
  !o?.birthRegion ? '' : o.birthRegion === XORIJ ? (o.birthDistrict ?? XORIJ) : [o.birthRegion, o.birthDistrict].filter(Boolean).join(', ')
