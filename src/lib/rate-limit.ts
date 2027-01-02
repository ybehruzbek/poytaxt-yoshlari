/**
 * Murojaat shakli va matndagi xato xabarlari uchun spam cheklovi va ishonchli mijoz IP'si (server tomonida ishlatiladi).
 *
 *  - Har bir funksiyaning hisoblagichi va kalitlari alohida: matndagi xato xabarlari murojaatlar limitini egallay olmaydi.
 *  - IP'dan qat'i nazar qo'yilgan chegaralar
 *    (soxta/ko'p manzil bilan bazani to'ldirishning oldi olinadi).
 *  - Faol (oyna ichidagi) hisoblagichlar xotirani bo'shatish uchun HECH QACHON o'chirilmaydi:
 *    joy tugasa, yangi manzillar rad etiladi ("fail closed").
 *  Hisoblagich jarayon xotirasida — bitta server nusxasi uchun. Bir nechta nusxada umumiy, TTL'li
 *  xotira (masalan, Redis INCR + EXPIRE) kerak bo'ladi.
 */
const WINDOW = 10 * 60 * 1000
const MAX_KEYS = 50_000 // har bir funksiya uçun alohida IP kalitlari çegarasi

/** Har bir funksiya öz hisoblagiçi bilan — biri ikkinçisining limitini egallab qöya olmaydi */
type Bucket = {
  limit: number
  global: number
  hits: Map<string, number[]>
  all: number[]
  lastSweep: number
}
const BUCKETS: Record<string, Bucket> = {}
const bucket = (scope: string, limit: number, global: number) =>
  (BUCKETS[scope] ??= { limit, global, hits: new Map(), all: [], lastSweep: 0 })

function sweep(b: Bucket, now: number) {
  for (const [k, ts] of b.hits) {
    const recent = ts.filter((t) => now - t < WINDOW)
    if (recent.length) b.hits.set(k, recent)
    else b.hits.delete(k)
  }
  b.lastSweep = now
}

/**
 * Bitta manzil (yoki hisob) uchun 10 daqiqalik chegara va butun sayt chegarasi. Sayt chegarasi atayin juda katta: u faqat bazani
 * to‘lib ketishdan saqlaydi. Kichik bo‘lsa, bir necha manzil uni to‘ldirib, arizalarni hamma uchun to‘xtatib qo‘yishi mumkin edi.
 * Arizalardagi asosiy to‘siq — Telegram tasdig‘i. Bir OTT yoki tadbirdagi odamlar bitta IP’dan chiqadi, shuning uchun e’lon kuni yetadigan qilib qo‘yilgan.
 */
const CHEGARA = {
  appeal: [20, 3_000], // murojaatlar
  'text-error': [10, 600], // matndagi xato (tasdiqsiz)
  membership: [300, 20_000], // a’zolik arizasi: butun OTT bitta Wi-Fi’dan yuborishi mumkin, har biri Telegram bilan tasdiqlanadi
  volunteer: [150, 5_000], // volontyorlik arizasi
  yetakchi: [150, 5_000], // yetakchi va koordinatorlar arizasi
  kalit: [30, 5_000], // shaxsiy havola bilan bajariladigan amallar: ariza chegarasini egallamaydi
  'rating-maqola': [15, 20_000], // bitta manzildan bitta maqolaga: baho reyting ballariga kiradi
  rating: [30, 5_000], // maqola bahosi va reaksiyasi
  guvohnoma: [1_200, 60_000], // guvohnoma fayllari
  portfolio: [20, 5_000], // portfolio PDF’i, hisob bo‘yicha: har safar yangidan yig‘iladi
  tekshiruv: [300, 30_000], // QR tekshiruvi
  tadbir: [200, 60_000], // tadbirga yozilish va davomat: bitta yordamchi ketma-ket skanerlaydi
  telegram: [900, 60_000], // Telegram tasdig‘i
  kabinet: [20, 5_000], // kabinetga parol bilan kirish
  'kabinet-hisob': [10, 20_000], // bitta login va manzil juftligi; sutkalik chegara bazada (lib/kabinet/sessiya.ts)
  anketa: [400, 50_000], // anketa: yozilgani o‘zi saqlanib boradi
  yutuq: [30, 5_000], // kabinetdagi amallar, hisob bo‘yicha
  'yetakchi-yozish': [120, 10_000], // yetakchining xabarlari, hisob bo‘yicha
  'yetakchi-yangi': [40, 5_000], // yetakchi o‘zi boshlagan yangi yozishmalar
  'yetakchi-tahrir': [30, 3_000], // kabinetda ma’lumot o‘zgartirish
  material: [400, 20_000], // tashkilot materiallari: avtomatik saqlash ham sanaladi
  korish: [120, 100_000], // ko‘rishlar hisobi
  'azo-yetakchiga': [40, 10_000], // a’zoning yetakchiga xabarlari
  'xodim-kirish': [15, 2_000], // panelga kirish va parolni tiklash
  'xodim-kod': [5, 500], // ikki bosqichli kirish kodi, hisob bo‘yicha
  'xodim-parol': [5, 500], // panel ichida joriy parolni so‘rash, hisob bo‘yicha
} as const

export function rateLimited(ip: string, scope: keyof typeof CHEGARA = 'appeal'): boolean {
  const b = bucket(scope, CHEGARA[scope][0], CHEGARA[scope][1])
  const now = Date.now()

  // 1) funksiya chegarasi — IP'ga bog'liq emas
  b.all = b.all.filter((t) => now - t < WINDOW)
  if (b.all.length >= b.global) {
    console.warn(`[chegara] ${scope}: butun sayt chegarasi to‘ldi`)
    return true
  }

  // 2) muddati o'tganlarnigina tozalaymiz; faol hisoblagichlarga tegmaymiz
  if (now - b.lastSweep > WINDOW || b.hits.size >= MAX_KEYS) sweep(b, now)
  if (b.hits.size >= MAX_KEYS && !b.hits.has(ip)) return true // joy yo'q — yangi kalit rad etiladi

  const recent = (b.hits.get(ip) ?? []).filter((t) => now - t < WINDOW)
  if (recent.length >= b.limit) {
    b.hits.set(ip, recent)
    return true
  }
  recent.push(now)
  b.hits.set(ip, recent)
  b.all.push(now)
  return false
}

const kunlar: { kun: string; son: Map<string, number> } = { kun: '', son: new Map() }
/** Kunlik chegara (Toshkent kuni): `max` martadan keyin “to‘ldi” qaytaradi. Joy tugasa, yangi kalit rad etiladi */
export function kunlikTolgan(kalit: string, max: number): boolean {
  const kun = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10)
  if (kunlar.kun !== kun) Object.assign(kunlar, { kun, son: new Map() })
  const n = kunlar.son.get(kalit) ?? 0
  if (n >= max || (!n && kunlar.son.size >= MAX_KEYS * 4)) return true
  kunlar.son.set(kalit, n + 1)
  return false
}

/**
 * Mijoz IP'si — faqat ishonchli proksi qo'shgan qiymatdan.
 * Serverda (Dokploy → Traefik) teskari proksi X-Forwarded-For oxiriga haqiqiy ulanish manzilini QO'SHADI;
 * chap tomondagi qiymatlarni esa mijoz o'zi yozib yuborishi mumkin. Shuning uchun o'ngdan
 * TRUSTED_PROXY_HOPS-inchi qiymat olinadi (sukut: 1). Mijoz yuborishi mumkin bo'lgan boshqa
 * sarlavhalar (X-Real-IP va h.k.) zaxira sifatida O'QILMAYDI — kutilmagan holatda umumiy kalit.
 */
export function clientIp(h: Headers): string {
  const hops = Math.max(1, Number(process.env.TRUSTED_PROXY_HOPS) || 1)
  const chain = (h.get('x-forwarded-for') ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
  if (chain.length < hops) return 'unknown'
  const ip = chain[chain.length - hops].toLowerCase()
  return /^[0-9a-f:.]{3,45}$/.test(ip) ? v6Prefix(ip) : 'unknown'
}

/**
 * IPv6 manzil /64 tarmoq qismi böyiça hisoblanadi: bitta abonentga butun /64 beriladi, aks holda
 * bir kişi undagi manzillarni almaştirib, limitni çetlab öta oladi. IPv4 (va ::ffff:IPv4) özgarmaydi.
 */
function v6Prefix(ip: string): string {
  if (!ip.includes(':') || ip.includes('.')) return ip
  const [head, tail = ''] = ip.split('::')
  const h = head ? head.split(':') : []
  const t = tail ? tail.split(':') : []
  const full = ip.includes('::') ? [...h, ...Array(Math.max(0, 8 - h.length - t.length)).fill('0'), ...t] : h
  if (full.length !== 8) return ip
  return `${full.slice(0, 4).map((x) => x.replace(/^0+(?=.)/, '')).join(':')}::/64`
}
