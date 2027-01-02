/**
 * Yoshlar yetakchisi va koordinatorlar guvohnomasi: lavozimlar va ariza holatlari — server va brauzer ikkalasi ishlatadi.
 * Yetakchi va hududiy koordinatorni Kengash administratori, fakultet va yo‘nalish koordinatorini avval
 * OTT yetakchisi, so‘ng administrator tasdiqlaydi.
 */
export const LAVOZIMLAR = [
  { v: 'yetakchi', t: 'Yoshlar yetakchisi', bosh: 'Yoshlar yetakchisi guvohnomasi', maydon: '', sana: 'Saylangan sana', d: 'Oliy ta’lim tashkilotidagi boshlang‘ich tashkilotning hisobot-saylov yig‘ilishida saylangan yoshlar yetakchisiga beriladi.' },
  { v: 'fakultet', t: 'Fakultet bosh koordinatori', bosh: 'Koordinator guvohnomasi', maydon: 'Fakulteti', sana: 'Saylangan sana', d: 'Fakultetda Ittifoq ishini tashkil etuvchi bosh koordinatorga beriladi. Arizani avval oliy ta’lim tashkilotining yoshlar yetakchisi tasdiqlaydi.' },
  { v: 'yonalish', t: 'Yo‘nalish koordinatori', bosh: 'Koordinator guvohnomasi', maydon: 'Yo‘nalishi', sana: 'Saylangan sana', d: 'Boshlang‘ich tashkilotda faoliyat yo‘nalishlaridan biriga mas’ul koordinatorga beriladi. Arizani avval oliy ta’lim tashkilotining yoshlar yetakchisi tasdiqlaydi.' },
  { v: 'fakyonalish', t: 'Fakultet yo‘nalish koordinatori', bosh: 'Koordinator guvohnomasi', maydon: 'Yo‘nalishi va fakulteti', sana: 'Saylangan sana', d: 'Fakultetda faoliyat yo‘nalishlaridan biriga mas’ul koordinatorga beriladi. Arizani avval oliy ta’lim tashkilotining yoshlar yetakchisi tasdiqlaydi.' },
  { v: 'hududiy', t: 'Hududiy koordinator', bosh: 'Koordinator guvohnomasi', maydon: 'Hududiy guruhi', sana: 'Saylangan sana', d: 'Oliy ta’lim tashkilotlarining hududiy guruhini muvofiqlashtiruvchi yoshlar yetakchisiga beriladi.' },
] as const

export type Lavozim = (typeof LAVOZIMLAR)[number]['v']
export const isLavozim = (x: unknown): x is Lavozim => LAVOZIMLAR.some((l) => l.v === x)
export const lavozim = (v: unknown) => LAVOZIMLAR.find((l) => l.v === v) ?? LAVOZIMLAR[0]

/** Arizasini avval OTT yetakchisi ko‘rib chiqadigan lavozimlar */
export const YETAKCHI_KORADI: readonly Lavozim[] = ['fakultet', 'yonalish', 'fakyonalish']
/** Kengash suratini olib tashlagan, hali ko‘rib chiqilayotgan koordinator arizasi: egasi yangisini qo‘yadi. Surati bor arizada almashtirilmaydi: yetakchi va Kengash ko‘rgan surat o‘zgarib qolmasin */
export const suratliAriza = (o: { post: string; status?: string | null; certNo?: string | null; photo?: unknown }) => YETAKCHI_KORADI.includes(o.post as Lavozim) && !o.certNo && !o.photo && (o.status === 'yangi' || o.status === 'tavsiya')

/** Yetakchi arizasini rad etish sababi: arizachiga oddiy rad javobi emas, faoliyat turini tanlash taklifi boradi (tgchat/faoliyat.ts) */
export const YETAKCHI_EMAS = 'Arizachi yoshlar yetakchisi emas: koordinatorlikni taklif qilish'

/**
 * Koordinatorga guvohnoma faqat OTT yetakchisi tasdiqlagach beriladi (2026-12-30 qarori). Qaytadi: nega hozir berib
 * bo‘lmasligi yoki null. Panel, bot va birga tasdiqlash shu qoidadan o‘tadi, bazada ham tekshiriladi (rahbar-qaror.ts).
 */
export function tasdiqTosigi(o: { post: string; status?: string | null; leaderReview?: string | null }): string | null {
  if (!YETAKCHI_KORADI.includes(o.post as Lavozim) || o.leaderReview === 'ha') return null
  if (o.leaderReview === 'yoq') return 'OTT yetakchisi bu arizani rad etgan, guvohnoma berilmaydi. Arizani sababi bilan rad eting.'
  if (o.status === 'tavsiya') return 'Ariza hozir OTT yetakchisida. Guvohnoma u tasdiqlagandan keyin beriladi.'
  return 'Bu OTTda guvohnomali yetakchi yo‘q. Avval yetakchiga guvohnoma bering: ariza uning kabinetiga o‘zi o‘tadi va u tasdiqlagach shu yerga qaytadi.'
}

/** Hududiy koordinatorlar instituti: 9 ta hududiy guruh */
export const GURUHLAR = Array.from({ length: 9 }, (_, i) => `${i + 1}-guruh`)
/** 60 kam edi: odamlar joy yetmagani uchun nomni qisqartirib yozgan (“texnologiyas fakultet”). Guvohnomaga sig‘dirish — satrlar.ts da */
export const FAKULTET_MAX = 120
/** Fakultet yoki yangi yo‘nalish nomi botdan yetakchiga ham boradi: nuqta, “/”, “:” va “@” qabul qilinmaydi — havola yozib yuborib bo‘lmaydi */
export const KAFEDRA = /kafedra|cafedra|кафедр/i
export const KAFEDRA_MATNI = 'Kafedra emas, fakultet nomini yozing. Masalan: Iqtisodiyot fakulteti.'
export const fakultetTogri = (s: string) => s.length >= 3 && s.length <= FAKULTET_MAX && /^[A-Za-z\u00C0-\u024F0-9'`´‘’ʻʼ“”",() -]+$/.test(s) && /[A-Za-z]{2}/.test(s)


/** Login sifatida yozilgan guvohnoma raqami: “y–2026–0001” → “Y-2026-0001”. Noto‘g‘ri bo‘lsa — null */
export const raqamOl = (x: string): string | null => {
  const s = x.replace(/\s+/g, '').replace(/[\u2010-\u2015\u2212]/g, '-').toUpperCase()
  return /^(?:(?:V|Y|YK|FK|FYK|HK)-)?\d{4}-\d{1,8}$/.test(s) ? s : null
}
