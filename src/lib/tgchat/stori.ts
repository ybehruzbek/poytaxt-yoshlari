import { NET_LABEL, type Net, NETS } from '@/lib/socials'

const INSTAGRAM = '@yoshlar.uzb'

/** Yangi a’zoga guvohnomadan keyin: Kengashning ijtimoiy tarmoqlari (saytdagi ro‘yxat, tugma ko‘rinishida) */
export const TARMOQ_XABARI =
  'O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashining faoliyatini kuzatib borish uchun quyidagi ijtimoiy tarmoqlarga obuna bo‘lish tavsiya etiladi. Ularda tadbirlar, tanlovlar va yoshlar uchun imkoniyatlar e’lon qilinadi.'

export type Tugma = { text: string; url: string }
export const tarmoqTugmalari = (s: Record<Net, string>): Tugma[] => NETS.filter((n) => s[n]).map((n) => ({ text: NET_LABEL[n], url: s[n] }))

/** Stori rasmi tagidagi izoh: tabrik va Kengash sahifasini belgilash */
export const storiIzohi = (tur: 'azo' | 'rahbar' | 'volontyor') =>
  [
    tur === 'azo' ? 'Tabriklaymiz! Endi Siz O‘zbekiston yoshlar ittifoqi safidasiz.' : tur === 'volontyor' ? 'Tabriklaymiz! Endi Siz Kengash volontyorlari safidasiz.' : 'Yangi vakolatingiz bilan tabriklaymiz!',
    `Bu quvonchli xabarni do‘stlaringiz bilan baham ko‘ring:\n1. Ushbu rasmni yuklab olib, Instagram Stories’ga joylang.\n2. Joylashda ${INSTAGRAM} sahifamizni belgilang (@).`,
    'Sahifamiz: https://www.instagram.com/yoshlar.uzb',
    `Rasmda ${tur !== 'rahbar' ? 'tug‘ilgan sanangiz va ' : ''}guvohnoma raqamingiz ko‘rinadi.`,
  ].join('\n\n')

/** Sahifa nomi “kod” ko‘rinishida: bosilsa nusxa olinadi va Telegramdagi begona @yoshlar hisobiga havola bo‘lib qolmaydi */
export const storiBelgisi = (izoh: string) => [{ type: 'code', offset: izoh.indexOf(INSTAGRAM), length: INSTAGRAM.length }]
