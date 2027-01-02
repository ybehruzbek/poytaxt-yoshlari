/** Talabalar tuzilmalari reyestri: turlari, yo‘nalishlari va holatlari. Server ham, brauzer ham ishlatadi */
export const TUZILMA_TURI = [
  { v: 'kengash', t: 'Talabalar kengashi', en: 'Student Council' },
  { v: 'ittifoq', t: 'Talabalar ittifoqi', en: 'Student Union' },
  { v: 'hukumat', t: 'Talabalar hukumati', en: 'Student Government' },
  { v: 'parlament', t: 'Talabalar parlamenti', en: 'Student Parliament' },
  { v: 'klub', t: 'Klub', en: 'Club' },
  { v: 'togarak', t: 'To‘garak', en: 'Study circle' },
  { v: 'uyushma', t: 'Uyushma', en: 'Association' },
  { v: 'assotsiatsiya', t: 'Assotsiatsiya', en: 'Association' },
  { v: 'hamjamiyat', t: 'Hamjamiyat', en: 'Community' },
  { v: 'harakat', t: 'Harakat', en: 'Movement' },
  { v: 'volontyor', t: 'Volontyorlik guruhi', en: 'Volunteer group' },
  { v: 'loyiha', t: 'Loyiha jamoasi', en: 'Project team' },
  { v: 'sport', t: 'Sport jamoasi', en: 'Sports team' },
  { v: 'ijodiy', t: 'Ijodiy jamoa', en: 'Creative group' },
  { v: 'ilmiy', t: 'Ilmiy jamiyat', en: 'Scientific society' },
  { v: 'boshqa', t: 'Boshqa', en: 'Student organisation' },
] as const
export type TuzilmaTuri = (typeof TUZILMA_TURI)[number]['v']
export const turi = (v: unknown) => TUZILMA_TURI.find((x) => x.v === v) ?? TUZILMA_TURI[15]

export const YONALISH = [
  { v: 'ilm', t: 'Ilm-fan va ta’lim', en: 'Science and education', c: 'kok' },
  { v: 'huquq', t: 'Huquq va huquqiy madaniyat', en: 'Law and legal culture', c: 'indigo' },
  { v: 'volontyorlik', t: 'Volontyorlik', en: 'Volunteering', c: 'pushti' },
  { v: 'xayriya', t: 'Xayriya', en: 'Charity', c: 'pushti' },
  { v: 'ekologiya', t: 'Ekologiya', en: 'Ecology', c: 'yashil' },
  { v: 'it', t: 'Axborot texnologiyalari', en: 'Information technology', c: 'kok' },
  { v: 'ai', t: 'Sun’iy intellekt', en: 'Artificial intelligence', c: 'kok' },
  { v: 'robot', t: 'Robototexnika', en: 'Robotics', c: 'kok' },
  { v: 'biznes', t: 'Biznes va startap', en: 'Business and startups', c: 'sariq' },
  { v: 'media', t: 'Media va jurnalistika', en: 'Media and journalism', c: 'sariq' },
  { v: 'madaniyat', t: 'Madaniyat va san’at', en: 'Culture and art', c: 'binafsha' },
  { v: 'sport', t: 'Sport va sog‘lom turmush', en: 'Sport and health', c: 'yashil' },
  { v: 'debat', t: 'Debat va intellektual o‘yinlar', en: 'Debate and mind games', c: 'indigo' },
  { v: 'xalqaro', t: 'Xalqaro hamkorlik', en: 'International cooperation', c: 'binafsha' },
  { v: 'liderlik', t: 'Liderlik va boshqaruv', en: 'Leadership and governance', c: 'indigo' },
  { v: 'tillar', t: 'Xorijiy tillar', en: 'Foreign languages', c: 'binafsha' },
  { v: 'vatan', t: 'Harbiy-vatanparvarlik', en: 'Military-patriotic', c: 'indigo' },
  { v: 'inklyuziya', t: 'Ijtimoiy himoya va inklyuziya', en: 'Social protection and inclusion', c: 'pushti' },
  { v: 'kitob', t: 'Kitobxonlik va adabiyot', en: 'Reading and literature', c: 'binafsha' },
  { v: 'turizm', t: 'Turizm', en: 'Tourism', c: 'yashil' },
  { v: 'kasb', t: 'Kasbiy rivojlanish', en: 'Career development', c: 'sariq' },
  { v: 'boshqa', t: 'Boshqa yo‘nalish', en: 'Other', c: 'kul' },
] as const
export type Yonalish = (typeof YONALISH)[number]['v']
export const yonalish = (v: unknown) => YONALISH.find((x) => x.v === v) ?? YONALISH[21]
export const RANG = { yashil: ['#1d7440', '#0d4526'], kok: ['#2260ad', '#113a75'], indigo: ['#3b4796', '#1f2860'], pushti: ['#a83260', '#6b1a3a'], sariq: ['#b4552a', '#7c3216'], binafsha: ['#6d3f98', '#432363'], kul: ['#4a5a6b', '#28333f'] } as const

export const QAMROV = [
  { v: 'ott', t: 'Bitta oliy ta’lim tashkilotida' },
  { v: 'otlararo', t: 'Bir nechta oliy ta’lim tashkilotida' },
  { v: 'shahar', t: 'Shahar miqyosida' },
] as const
export type Qamrov = (typeof QAMROV)[number]['v']

/** Ariza yo‘li: yetakchi tavsiyasi → Kengash qarori → reyestr. OTTda yetakchi bo‘lmasa yoki qamrov shahar bo‘lsa, darhol Kengashga boradi */
export const TUZILMA_HOLATI = {
  yetakchida: { t: 'Yoshlar yetakchisida', c: 'feruza' },
  kengashda: { t: 'Kengash qarorini kutmoqda', c: 'sariq' },
  tuzatish: { t: 'Tuzatishga qaytarilgan', c: 'sariq' },
  qabul: { t: 'Ro‘yxatdan o‘tgan', c: 'yashil' },
  rad: { t: 'Rad etilgan', c: 'qizil' },
  bekor: { t: 'Ro‘yxatdan chiqarilgan', c: 'kul' },
} as const
export type TuzilmaHolati = keyof typeof TUZILMA_HOLATI

/** Nomda tashkiliy shakli aytilmagan bo‘lsa, qo‘shiladi: KodLab → “KodLab” loyiha jamoasi */
export const toliqNomi = (x: { name: string; kind: string }) => {
  const n = x.name.trim()
  if (/[“”]/.test(n) && n.includes(' ')) return n
  if (/\s/.test(n) && /(klubi|kengashi|ittifoqi|hukumati|parlamenti|to‘garagi|uyushmasi|assotsiatsiyasi|hamjamiyati|harakati|guruhi|jamoasi|jamiyati|tashkiloti|markazi)$/i.test(n)) return n
  const S: Partial<Record<TuzilmaTuri, string>> = { klub: 'klubi', togarak: 'to‘garagi', uyushma: 'uyushmasi', assotsiatsiya: 'assotsiatsiyasi', hamjamiyat: 'hamjamiyati', harakat: 'harakati', boshqa: 'talabalar tuzilmasi' }
  return `“${n.replace(/[“”]/g, '')}” ${S[x.kind as TuzilmaTuri] ?? turi(x.kind).t.toLowerCase()}`
}
/** Jo‘nalish kelishigi: klubiga, lekin “klub” → klubga, “markaz” → markazga, “to‘garak” → to‘garakka */
export const ga = (t: string) => t + (/k$/i.test(t) ? 'ka' : /q$/i.test(t) ? 'qa' : 'ga')
export const ISHLAR_MAX = 3
/** Faoliyat joyi: oliy ta’lim tashkiloti yoki kengroq qamrov */
export const joyi = (x: { scope: string; place?: string | null }) => (x.scope === 'ott' ? (x.place ?? '') : x.scope === 'otlararo' ? 'Bir nechta oliy ta’lim tashkilotida' : 'Toshkent shahri miqyosida')
