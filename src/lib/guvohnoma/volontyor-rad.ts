import { XORIJ } from '@/lib/shaxs'

const HUDUD_BOSHI = 'Bu yerda faqat Toshkent shahridagi tadbirlarga volontyor qabul qilinadi'
/** Boshqa viloyatdagi arizachi: qayerga murojaat qilishi ham yoziladi */
export const hududRad = (region: string) => `${HUDUD_BOSHI}, arizangizda esa ${region} ko‘rsatilgan. Ittifoqning ${region} bo‘yicha Kengashiga murojaat qiling`
const UMUMIY = ['Suratingiz talabga mos emas', 'Arizadagi ma’lumotlar to‘liq yoki aniq emas', 'Yoshingiz tanlangan yo‘nalish talabiga mos emas', 'Tanlangan yo‘nalish bo‘yicha hozircha volontyor yetarli']

/** Volontyorlik arizasini rad etish sabablari: boshqa viloyatdan bo‘lsa, birinchisi shu haqida */
export function volRadSabablari(region: string | null | undefined): string[] {
  const boshqa = !!region && region !== 'Toshkent shahri' && region !== XORIJ
  return boshqa ? [hududRad(region), ...UMUMIY] : UMUMIY
}

/** Arizachiga boradigan xabar. Hudud sabab bo‘lsa, qayta ariza berish taklif qilinmaydi: natijasi o‘zgarmaydi */
export const volRadXabari = (sabab: string) =>
  `Volontyorlik arizangiz rad etildi.\nSababi: ${sabab.trim().replace(/\.$/, '')}.\n\n${sabab.startsWith(HUDUD_BOSHI) ? 'Savolingiz bo‘lsa, shu yerga yozing.' : 'Kamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.'}`
