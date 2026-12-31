/** Boshlang‘ich tashkilot materiallari: turlari, holatlari va yuborishdan oldingi tekshiruv. Server va brauzer birga ishlatadi */
export const TURLAR = [
  { v: 'yangilik', t: 'Yangilik', d: 'Bo‘lib o‘tgan voqea yoki natija', soat: 9 },
  { v: 'elon', t: 'E’lon', d: 'Tanlov, ro‘yxatdan o‘tish, taklif', soat: 4 },
  { v: 'maqola', t: 'Maqola', d: 'Tahlil, suhbat, tajriba', soat: 27 },
  { v: 'tadbir', t: 'Tadbir', d: 'Hali bo‘lib o‘tmagan tadbir', soat: 9 },
  { v: 'albom', t: 'Fotoalbom', d: '5 tadan 30 tagacha surat', soat: 9 },
  { v: 'video', t: 'Video', d: 'YouTube havolasi bilan', soat: 27 },
] as const
export type Tur = (typeof TURLAR)[number]['v']
export const isTur = (x: unknown): x is Tur => TURLAR.some((t) => t.v === x)
export const turi = (v: unknown) => TURLAR.find((t) => t.v === v) ?? TURLAR[0]

export const HOLATLAR = {
  qoralama: ['Qoralama', ''],
  navbatda: ['Tekshiruvni kutmoqda', 'sariq'],
  korilmoqda: ['Ko‘rib chiqilmoqda', 'sariq'],
  qaytarildi: ['Qayta ishlashga yuborilgan', 'qizil'],
  rad: ['Rad etilgan', 'qizil'],
  rejada: ['E’lon vaqti belgilangan', 'yashil'],
  elon: ['E’lon qilingan', 'yashil'],
  olindi: ['Saytdan olingan', ''],
} as const
export type Holat = keyof typeof HOLATLAR
/** Tashkilot o‘zgartira oladigan holatlar */
export const tahrirlanadi = (h: unknown) => h === 'qoralama' || h === 'qaytarildi'
/** Matbuot xizmati qaror qabul qiladigan holatlar */
export const tekshiriladi = (h: unknown) => h === 'navbatda' || h === 'korilmoqda'

export const MEZONLAR = [
  { k: 'dolzarb', t: 'Dolzarbligi' },
  { k: 'aniq', t: 'Aniqligi' },
  { k: 'matn', t: 'Matni va imlosi' },
  { k: 'media', t: 'Rasm va video' },
  { k: 'foyda', t: 'Yoshlar uchun foydasi' },
] as const
export type Baho = Record<(typeof MEZONLAR)[number]['k'], number>
export const bahoTogri = (x: unknown): x is Baho => !!x && typeof x === 'object' && MEZONLAR.every(({ k }) => Number.isInteger((x as Baho)[k]) && (x as Baho)[k] >= 1 && (x as Baho)[k] <= 5)
/** Har bir baho 4 ball: jami 20 dan 100 gacha */
export const bahoJami = (b: Baho) => MEZONLAR.reduce((a, { k }) => a + b[k] * 4, 0)

export const ALBOM_TURI = [['uchrashuv', 'Uchrashuv'], ['yigilish', 'Yig‘ilish'], ['forum', 'Forum'], ['taqdimot', 'Taqdimot'], ['sayohat', 'Sayohat'], ['sport', 'Sport']] as const

export type Rasm = { id: number; alt: string }
export type Mazmun = { title: string; excerpt: string; body: string; eventDate: string; eventPlace: string; albumType: string; video: string; authorName: string; photos: Rasm[]; rozi: boolean; huquq: boolean; togri: boolean; voyaga: boolean }
export const MAYDON: Record<string, string> = { title: 'Sarlavha', excerpt: 'Qisqacha mazmuni', body: 'To‘liq matn', eventDate: 'Sana va vaqti', eventPlace: 'Joyi', albumType: 'Albom turi', video: 'Video havolasi', authorName: 'Muallif', photos: 'Rasmlar' }
export const CHEK = { title: 110, excerpt: 320, body: 12_000, eventPlace: 120, authorName: 80, alt: 160, rasm: 30 }

/** youtube.com/watch?v=, youtu.be/, /shorts/ → video raqami */
export function youtubeId(s: string): string | null {
  try {
    const u = new URL(s.trim())
    const h = u.hostname.replace(/^(www|m)\./, '')
    const id = h === 'youtu.be' ? u.pathname.slice(1) : h === 'youtube.com' ? (u.searchParams.get('v') ?? /^\/(?:shorts|live|embed)\/([\w-]+)/.exec(u.pathname)?.[1] ?? '') : ''
    return /^[\w-]{11}$/.test(id) ? id : null
  } catch {
    return null
  }
}

export type Tekshiruv = { t: string; ok: boolean; shart: boolean }
/** Yuborishdan oldingi ro‘yxat. `shart` bajarilmasa, yuborib bo‘lmaydi; qolgani — maslahat */
export function tekshiruv(tur: Tur, m: Mazmun, hozir = Date.now()): Tekshiruv[] {
  const r: Tekshiruv[] = []
  const q = (t: string, ok: boolean, shart = true) => r.push({ t, ok, shart })
  q('Sarlavha yozilgan', m.title.trim().length >= 10)
  q('Sarlavha 70 belgidan qisqa', m.title.trim().length <= 70, false)
  q('Sarlavha katta harflar bilan yozilmagan', !/\p{Lu}{2,}(?:\s+\p{Lu}{2,}){2,}/u.test(m.title))
  q('Muallif ko‘rsatilgan', m.authorName.trim().length >= 5)
  if (tur !== 'albom') q('Qisqacha mazmuni 40 belgidan kam emas', m.excerpt.trim().length >= 40)
  if (tur === 'yangilik' || tur === 'maqola' || tur === 'elon' || tur === 'tadbir') q(tur === 'maqola' ? 'Matn kamida 1 000 belgi' : 'Matn kamida 200 belgi', m.body.trim().length >= (tur === 'maqola' ? 1000 : 200))
  if (tur === 'yangilik' || tur === 'albom') q('Voqea sanasi va joyi ko‘rsatilgan', !!m.eventDate && m.eventPlace.trim().length >= 3)
  if (tur === 'tadbir') q('Tadbir vaqti kelajakda, joyi yozilgan', !!m.eventDate && Date.parse(m.eventDate) > hozir && m.eventPlace.trim().length >= 3)
  if (tur === 'video') q('YouTube havolasi to‘g‘ri', !!youtubeId(m.video))
  if (tur === 'albom') q('Kamida 5 ta surat', m.photos.length >= 5)
  else if (tur !== 'video') q('Kamida bitta rasm', m.photos.length >= 1)
  if (m.photos.length) q('Har bir rasmga izoh yozilgan', m.photos.every((p) => p.alt.trim().length >= 5))
  q('Ma’lumot to‘g‘riligi tasdiqlangan', m.togri)
  if (tur !== 'video' || m.photos.length) q('Rasm va videodan foydalanish huquqi bor', m.huquq)
  q('Tasvirdagi shaxslar rozi', m.rozi)
  return r
}

const uch = (s: string) => {
  const t = ` ${s.toLocaleLowerCase('uz').replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  return new Set(Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => t.slice(i, i + 3)))
}
/** Matnlar o‘xshashligi, 0–1 (uch harfli bo‘laklar bo‘yicha) */
export function oxshashlik(a: string, b: string): number {
  const [x, y] = [uch(a), uch(b)]
  if (!x.size || !y.size) return 0
  let n = 0
  for (const k of x) if (y.has(k)) n++
  return n / (x.size + y.size - n)
}

const TZ = 5 * 3_600_000
/** Sanasi o‘zgarmaydigan ishlanmaydigan bayram kunlari (Mehnat kodeksi). Hayit kunlari har yili alohida e’lon qilinadi */
const BAYRAM_KUNLARI = new Set(['01-01', '03-08', '03-21', '05-09', '09-01', '10-01', '12-08'])
/** Ish vaqti (dushanba–juma, 9:00–18:00, Toshkent; bayram kunlari sanalmaydi) bo‘yicha `soat` ish soatidan keyingi payt */
export function ishMuddati(bosh: Date, soat: number): Date {
  let t = bosh.getTime() + TZ
  let qoldi = soat * 3_600_000
  for (let i = 0; i < 400 && qoldi > 0; i++) {
    const d = new Date(t)
    const kun = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())
    const [och, yop] = [kun + 9 * 3_600_000, kun + 18 * 3_600_000]
    const dam = d.getUTCDay() === 0 || d.getUTCDay() === 6 || BAYRAM_KUNLARI.has(d.toISOString().slice(5, 10))
    if (dam || t >= yop) {
      t = kun + 24 * 3_600_000 + 9 * 3_600_000
      continue
    }
    if (t < och) t = och
    const n = Math.min(yop - t, qoldi)
    t += n
    qoldi -= n
  }
  return new Date(t - TZ)
}
