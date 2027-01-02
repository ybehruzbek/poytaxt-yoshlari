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
  { v: 'jamiyat', t: 'Jamiyat', en: 'Society' },
  { v: 'federatsiya', t: 'Federatsiya', en: 'Federation' },
  { v: 'liga', t: 'Liga', en: 'League' },
  { v: 'forum', t: 'Forum', en: 'Forum' },
  { v: 'markaz', t: 'Talabalar markazi', en: 'Student Centre' },
  { v: 'akademiya', t: 'Talabalar akademiyasi', en: 'Student Academy' },
  { v: 'startap', t: 'Startap jamoasi', en: 'Startup team' },
  { v: 'media', t: 'Media jamoasi', en: 'Media team' },
  { v: 'boshqa', t: 'Boshqa', en: 'Student organisation' },
] as const
export type TuzilmaTuri = (typeof TUZILMA_TURI)[number]['v']
export const turi = (v: unknown) => TUZILMA_TURI.find((x) => x.v === v) ?? TUZILMA_TURI[TUZILMA_TURI.length - 1]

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
  { v: 'debat', t: 'Debat, notiqlik va munozara', en: 'Debate and public speaking', c: 'indigo' },
  { v: 'intellekt', t: 'Intellektual o‘yinlar va shaxmat', en: 'Mind games and chess', c: 'indigo' },
  { v: 'xalqaro', t: 'Xalqaro hamkorlik', en: 'International cooperation', c: 'binafsha' },
  { v: 'liderlik', t: 'Liderlik va boshqaruv', en: 'Leadership and governance', c: 'indigo' },
  { v: 'tillar', t: 'Xorijiy tillar', en: 'Foreign languages', c: 'binafsha' },
  { v: 'vatan', t: 'Harbiy-vatanparvarlik', en: 'Military-patriotic', c: 'indigo' },
  { v: 'inklyuziya', t: 'Ijtimoiy himoya va inklyuziya', en: 'Social protection and inclusion', c: 'pushti' },
  { v: 'kitob', t: 'Kitobxonlik va adabiyot', en: 'Reading and literature', c: 'binafsha' },
  { v: 'turizm', t: 'Turizm', en: 'Tourism', c: 'yashil' },
  { v: 'kasb', t: 'Kasbiy rivojlanish', en: 'Career development', c: 'sariq' },
  { v: 'musiqa', t: 'Musiqa, teatr va raqs', en: 'Music, theatre and dance', c: 'binafsha' },
  { v: 'foto', t: 'Foto, video va kino', en: 'Photo, video and film', c: 'sariq' },
  { v: 'kibersport', t: 'Kibersport', en: 'Esports', c: 'kok' },
  { v: 'moliya', t: 'Iqtisodiyot va moliyaviy savodxonlik', en: 'Economics and financial literacy', c: 'sariq' },
  { v: 'psixologiya', t: 'Psixologiya va mentorlik', en: 'Psychology and mentoring', c: 'pushti' },
  { v: 'tibbiyot', t: 'Tibbiyot va salomatlik', en: 'Medicine and health', c: 'yashil' },
  { v: 'boshqa', t: 'Boshqa yo‘nalish', en: 'Other', c: 'kul' },
] as const
export type Yonalish = (typeof YONALISH)[number]['v']
export const yonalish = (v: unknown) => YONALISH.find((x) => x.v === v) ?? YONALISH[YONALISH.length - 1]
/**
 * Toifa: 24 tur va 29 yo‘nalish ro‘yxatni ko‘rish uchun juda mayda. Shuning uchun ular o‘nta toifaga yig‘iladi. Toifa saqlanmaydi, turi va
 * yo‘nalishidan chiqadi: rahbar hech narsa tanlamaydi, ro‘yxat o‘zgarsa, eski yozuvlar ham o‘zi to‘g‘rilanadi. `ikon` — ikon.json dagi belgi.
 */
export const TOIFA = [
  { v: 'kengash', t: 'Talabalar kengashlari', ikon: 'liderlik', yon: [] },
  { v: 'volontyorlik', t: 'Volontyorlik va ekologiya', ikon: 'volontyorlik', yon: ['volontyorlik', 'xayriya', 'ekologiya', 'inklyuziya'] },
  { v: 'debat', t: 'Debat va intellektual o‘yinlar', ikon: 'debat', yon: ['debat', 'intellekt'] },
  { v: 'ijod', t: 'Madaniyat va san’at', ikon: 'madaniyat', yon: ['madaniyat', 'musiqa', 'foto'] },
  { v: 'kitob', t: 'Kitobxonlik va xorijiy tillar', ikon: 'kitob', yon: ['kitob', 'tillar'] },
  { v: 'ilm', t: 'Ilm-fan va salomatlik', ikon: 'ilm', yon: ['ilm', 'tibbiyot', 'psixologiya'] },
  { v: 'texno', t: 'Texnologiya va kibersport', ikon: 'it', yon: ['it', 'ai', 'robot', 'kibersport'] },
  { v: 'biznes', t: 'Biznes va kasb', ikon: 'biznes', yon: ['biznes', 'moliya', 'kasb'] },
  { v: 'sport', t: 'Sport va turizm', ikon: 'sport', yon: ['sport', 'turizm'] },
  { v: 'jamiyat', t: 'Liderlik, media va huquq', ikon: 'media', yon: ['liderlik', 'media', 'huquq', 'xalqaro', 'vatan'] },
  { v: 'boshqa', t: 'Boshqa tuzilmalar', ikon: 'boshqa', yon: [] },
] as const satisfies readonly { v: string; t: string; ikon: string; yon: readonly string[] }[]
export type Toifa = (typeof TOIFA)[number]['v']
/** Yo‘nalishi yozilmagan tuzilmada turi yordam beradi: sport jamoasi, volontyorlik guruhi… */
const TURDAN: Record<string, Toifa> = { volontyor: 'volontyorlik', sport: 'sport', ijodiy: 'ijod', ilmiy: 'ilm', startap: 'biznes', media: 'jamiyat' }
export const toifasi = (x: { kind?: string | null; direction?: string | null }): (typeof TOIFA)[number] => {
  const v = ['kengash', 'ittifoq', 'hukumat', 'parlament'].includes(x.kind ?? '') ? 'kengash' : x.kind === 'volontyor' ? 'volontyorlik' : (TOIFA.find((t) => (t.yon as readonly string[]).includes(x.direction ?? ''))?.v ?? TURDAN[x.kind ?? ''] ?? 'boshqa')
  return TOIFA.find((t) => t.v === v)!
}
export const RANG = { yashil: ['#1d7440', '#0d4526'], kok: ['#2260ad', '#113a75'], indigo: ['#3b4796', '#1f2860'], pushti: ['#a83260', '#6b1a3a'], sariq: ['#b4552a', '#7c3216'], binafsha: ['#6d3f98', '#432363'], kul: ['#4a5a6b', '#28333f'] } as const

export const QAMROV = [
  { v: 'ott', t: 'Bitta oliy ta’lim tashkilotida' },
  { v: 'otlararo', t: 'Bir nechta oliy ta’lim tashkilotida' },
  { v: 'shahar', t: 'Shahar miqyosida' },
] as const
export type Qamrov = (typeof QAMROV)[number]['v']

/** Ariza yo‘li: yetakchi tavsiyasi → Kengash qarori → reyestr. Yetakchi tizimda ro‘yxatdan o‘tmagan bo‘lsa, ariza uni kutadi; qamrovi keng bo‘lsa, darhol Kengashga boradi */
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
  // rahbarlar qo‘shtirnoqni har xil yozadi: "Nomi", ,,Nomi'' — hammasi “Nomi” ko‘rinishiga keladi
  const n = x.name.trim().replace(/[,„«]{1,2}\s*([^",„“”«»]+?)\s*["”»]/g, '“$1”').replace(/["“„«]+([^"“”„«»]+)["”“»]+/g, '“$1”').replace(/"/g, '').replace(/\s+/g, ' ').replace(/[.,;]+$/, '').trim()
  // tashkiliy shakli nomning o‘zida bor: “Chess Club”, Zakovat klubi, Kimyogarlar jamiyati
  if (/(klub|club|клуб|kengash|council|совет|ittifoq|union|союз|hukumat|parlament|to‘garag|to[’']garag|кружок|uyushma|assotsiatsiya|association|hamjamiyat|community|сообщество|harakat|движение|guruh|group|группа|jamoa|team|команда|jamiyat|society|общество|tashkilot|markaz|center|centre|центр|hub|liga|league|forum|akademiya|academy|maktab|school|studiya|studio|студия|committee|federatsiya)/i.test(n)) return n
  const S: Partial<Record<TuzilmaTuri, string>> = { klub: 'klubi', togarak: 'to‘garagi', uyushma: 'uyushmasi', assotsiatsiya: 'assotsiatsiyasi', hamjamiyat: 'hamjamiyati', harakat: 'harakati', boshqa: 'talabalar tuzilmasi' }
  if (/^“[^”]+”$/.test(n)) return `${n} ${S[x.kind as TuzilmaTuri] ?? turi(x.kind).t.toLowerCase()}`
  return `“${n.replace(/[“”]/g, '')}” ${S[x.kind as TuzilmaTuri] ?? turi(x.kind).t.toLowerCase()}`
}
/** Jo‘nalish kelishigi: klubiga, lekin “klub” → klubga, “markaz” → markazga, “to‘garak” → to‘garakka */
export const ga = (t: string) => t + (/k$/i.test(t) ? 'ka' : /q$/i.test(t) ? 'qa' : 'ga')
export const ISHLAR_MAX = 3
/** Faoliyat joyi: oliy ta’lim tashkiloti yoki kengroq qamrov */
export const joyi = (x: { scope: string; place?: string | null }) => (x.scope === 'ott' ? (x.place ?? '') : x.scope === 'otlararo' ? 'Bir nechta oliy ta’lim tashkilotida' : 'Toshkent shahri miqyosida')

/** Qanchalik tez-tez yig‘iladi */
export const UCHRASHISH = ['Har hafta', 'Oyda ikki marta', 'Oyda bir marta', 'Tadbirga qarab'] as const
/** Kengashdan kerakli yordam: bir nechtasi tanlanadi */
export const YORDAM = ['Moliyalashtirish', 'Xona', 'Jihoz', 'A’zolarni jalb qilish', 'Hamkor topish', 'Loyiha yozish', 'Mentorlik', 'Axborot yoritish', 'Tadbir tashkil etish', 'Huquqiy maslahat'] as const

/** Bitta ish: nima qilingan, qachon (YYYY-MM), necha kishi qatnashgan va dalil havolasi */
export type Ish = { t: string; oy: string; soni: number; link: string }
export const ishlar = (x: unknown): Ish[] =>
  (Array.isArray(x) ? x : []).filter((v): v is Ish => !!v && typeof v === 'object' && typeof (v as Ish).t === 'string').map((v) => ({ t: v.t, oy: String(v.oy ?? ''), soni: Number(v.soni) || 0, link: String(v.link ?? '') }))
export const OYLAR = ['Yanvar', 'Fevral', 'Mart', 'Aprel', 'May', 'Iyun', 'Iyul', 'Avgust', 'Sentabr', 'Oktabr', 'Noyabr', 'Dekabr'] as const
export const oyNomi = (oy: string) => (/^\d{4}-\d\d$/.test(oy) ? `${oy.slice(5)}.${oy.slice(0, 4)}` : '')

/** Yoshlar yetakchisining xulosasi: tuzilma haqiqatan ishlayaptimi */
export const XULOSA = [
  { v: 'doimiy', t: 'Doimiy ishlaydi' },
  { v: 'bazan', t: 'Ba’zan faoliyat yuritadi' },
  { v: 'qogozda', t: 'Faqat qog‘ozda bor' },
  { v: 'bilmayman', t: 'Bilmayman' },
] as const
export const xulosaNomi = (v: unknown) => XULOSA.find((x) => x.v === v)?.t ?? ''

/** Ro‘yxatdan o‘tish uchun yetakchi shu uchtasini tasdiqlaydi: guvohnoma shu tasdiqsiz berilmaydi */
export const TASDIQ = [
  { v: 'bor', t: 'Tuzilma tashkilotimizda haqiqatan bor' },
  { v: 'rahbar', t: 'Rahbari haqiqatan shu kishi' },
  { v: 'malumot', t: 'Ma’lumotlarini tekshirdim, ular haqqoniy' },
] as const
/** Xatlovdagi tuzilma haqida yetakchining javobi: rahbar savolnomani to‘ldirmagan bo‘lsa ham belgilanadi */
export const XATLOV = [
  { v: 'bor', t: 'Ishlaydi', tone: 'green' },
  { v: 'yoq', t: 'Bunday tuzilma yo‘q', tone: 'pink' },
  { v: 'toxtagan', t: 'Faoliyati to‘xtagan', tone: 'brown' },
  { v: 'bilmayman', t: 'Bilmayman', tone: 'yellow' },
] as const
export const xatlovi = (v: unknown) => XATLOV.find((x) => x.v === v)

/** Saytda chiqadigan matnlar: Kengash ularni paneldan tahrirlaydi. Uzunligi shakldagi bilan bir xil */
export const MATN = [
  { k: 'goal', t: 'Tuzilma haqida', max: 800, rows: 4 },
  { k: 'gives', t: 'Qatnashganlar nimaga ega bo‘ladi (har biri yangi qatorda)', max: 600, rows: 3 },
  { k: 'history', t: 'Tarixi', max: 1500, rows: 4 },
  { k: 'results', t: 'Yutuqlari (har biri yangi qatorda)', max: 800, rows: 3 },
  { k: 'meet', t: 'Mashg‘ulot vaqti', max: 120, rows: 1 },
  { k: 'meetPlace', t: 'Mashg‘ulot joyi', max: 160, rows: 1 },
  { k: 'join', t: 'Qanday qo‘shiladi', max: 300, rows: 2 },
  { k: 'founder', t: 'Asoschisi', max: 160, rows: 1 },
  { k: 'headRole', t: 'Rahbarning vazifasi', max: 60, rows: 1 },
  { k: 'headAbout', t: 'Rahbar haqida', max: 600, rows: 3 },
] as const
export type MatnKaliti = (typeof MATN)[number]['k']

/** Har biri alohida qatorda yozilgan ro‘yxat: yutuqlar, qatnashganlar oladigan narsalar */
export const qatorlari = (s?: string | null): string[] => (s ?? '').split('\n').map((x) => x.replace(/^[\s•*–-]+/, '').trim()).filter((x) => x.length > 2).slice(0, 12)
/** Rahbarning unvoni: har bir tuzilmada o‘zicha ataladi, ro‘yxatdan tanlanadi yoki yoziladi */
export const UNVON = ['Rahbar', 'Prezident', 'Rais', 'Direktor', 'Koordinator', 'Kapitan', 'Yetakchi', 'Ta’sischi'] as const

/** Boshqaruv tarkibi: rahbar bilan birga tuzilmani yuritadigan kishilar. Telefoni faqat yetakchi va Kengashga ko‘rinadi */
export type Azo = { n: string; v: string; t: string; och: boolean }
export const TARKIB_MAX = 8
export const VAZIFA = ['O‘rinbosar', 'Koordinator', 'Kotib', 'Kengash a’zosi', 'Loyihalar bo‘yicha mas’ul', 'Media bo‘yicha mas’ul', 'Moliya bo‘yicha mas’ul', 'Murabbiy', 'Ustoz'] as const
export const tarkib = (x: unknown): Azo[] =>
  (Array.isArray(x) ? x : []).filter((v): v is Azo => !!v && typeof v === 'object' && typeof (v as Azo).n === 'string').map((v) => ({ n: v.n, v: String(v.v ?? ''), t: String(v.t ?? ''), och: v.och === true }))

/** Universitet tuzilmani rasman tan olganmi: inventarizatsiyada muhim belgi */
export const RASMIY = [
  { v: 'buyruq', t: 'Ha, rektor buyrug‘i bor' },
  { v: 'kelishilgan', t: 'Og‘zaki kelishilgan, hujjati yo‘q' },
  { v: 'yoq', t: 'Yo‘q, o‘zimiz ochganmiz' },
] as const
export const rasmiyNomi = (v: unknown) => RASMIY.find((x) => x.v === v)?.t ?? ''
