import { OTT_BOSHQA_NOMI } from '@/config/ottlar'
import { TUMANLAR } from '@/config/tumanlar'

import { mosmi, qisqartma, tekis } from './qidir'
import type { Band } from './shaxs'

/** O‘qish yoki ish joyi nomini tekshirish. Brauzer ham, server ham ishlatadi. */

const HUDUDIY = new Set(['shahar', 'shahri', 'shahr', 'shaharchasi', 'tuman', 'tumani', 'viloyat', 'viloyati', 'respublikasi', 'respublika', 'mfy', 'mahalla', 'mahallasi', 'qishloq', 'qishlogi', 'ozbekiston'])
const soz = (s: string) => tekis(s).split(' ').filter(Boolean)
for (const [h, l] of Object.entries(TUMANLAR)) for (const x of [h, ...l]) soz(x).forEach((w) => HUDUDIY.add(w))

const BOSH = /^(yoq|yok|net|none|ish(siz|lamayman|lamaydi)?|uy(da)?|vaqtincha.*|hozircha.*|hech.*|bilmayman|oqimayman|oqiyman|ishlayman|talaba|oquvchi|maktab|kollej|litsey|texnikum|universitet|institut|korxona|tashkilot|firma|test|\W*)$/
const MUASSASA = /maktab|litsey|kollej|texnikum|gimnaziya|internat|akademiya|universitet|institut|oquv|markaz/

/** Faqat joy nomi (“Chust shahar”, “Toshkent”) — tashkilot nomi emas */
export const faqatJoy = (nom: string) => {
  const s = soz(nom)
  return s.length > 0 && s.every((w) => HUDUDIY.has(w))
}

export function joyXatosi(band: Band, nom: string): string | null {
  const t = tekis(nom).trim().replace(/\s+/g, ' ')
  if (nom.length < 3 || nom.length > 200 || !/\p{L}{2}/u.test(nom) || BOSH.test(t))
    return band === 'ishlaydi' ? 'Korxona yoki tashkilot nomini to‘liq yozing.' : 'Ta’lim muassasasi nomini to‘liq yozing.'
  if (faqatJoy(nom)) return band === 'ishlaydi' ? 'Bu hudud nomi. Korxona yoki tashkilot nomini yozing.' : 'Bu hudud nomi. Ta’lim muassasasi nomini yozing.'
  if (band === 'oquvchi' && !MUASSASA.test(t)) return 'Muassasa turini ham yozing, masalan: 17-maktab yoki Olmazor texnikumi.'
  return null
}

/** “17”, “17 maktab” → “17-maktab”; tuman nomi oldiga qo‘shiladi: “Yunusobod tumani, 17-maktab” */
export function muassasaNomi(tuman: string, nom: string): string {
  const n = nom.replace(/^№?\s*(\d{1,3})$/, '$1-maktab').replace(/^№?\s*(\d{1,3})\s+(?=maktab|sonli|umum)/i, '$1-')
  const asos = tekis(tuman).split(' ')[0]
  return !tuman || soz(n).includes(asos) ? n : `${tuman}, ${n}`
}

/** Qo‘lda yozilgan nom ro‘yxatdagi qaysi OTT: “Kiut” → “Toshkent kimyo xalqaro universiteti”. Aniq bittasi topilmasa — null */
export function ottTop(nom: string, royxat: string[]): string | null {
  const t = soz(nom).join(' ')
  const aniq = royxat.find((x) => soz(x).join(' ') === t)
  if (aniq) return aniq
  // avvalgi nomi yoki qisqartmasi: “Qurolli Kuchlar akademiyasi”, “IIV akademiyasi”
  const boshqa = royxat.find((x) => OTT_BOSHQA_NOMI[x]?.some((y) => soz(y).join(' ') === t))
  if (boshqa) return boshqa
  const asosiy = soz(nom).filter((w) => !/^(universitet|universiteti|university|instituti?)$/.test(w))
  if (asosiy.length === 1) {
    const q = royxat.filter((x) => qisqartma(asosiy[0], x)).sort((a, b) => a.length - b.length)
    const bosh = q.filter((x) => !/filial|fakultet|kampus/i.test(x))
    if (bosh.length === 1) return bosh[0]
    if (q.length === 1) return q[0]
  }
  const yozilgani = boshqachaYozilgan(nom, royxat)
  if (yozilgani) return yozilgani
  const m = t.length > 5 ? royxat.filter((x) => mosmi(nom, x)) : []
  const mb = m.filter((x) => !/filial|fakultet|kampus/i.test(x))
  if (mb.length === 1) return mb[0]
  // yagona mos kelgani filial bo‘lsa, yozilgan nomda shu filialnigina bildiradigan so‘z bo‘lishi kerak: “Toshkent davlat pedagogika universiteti” boshqa davlat universitetining filiali emas
  return m.length === 1 && soz(nom).some((w) => w.length > 3 && !UMUMIY.test(w) && royxat.filter((x) => soz(x).some((z) => yaqin(w, z))).length === 1) ? m[0] : null
}

/** Inglizcha yoki boshqacha yoziladigan so‘zlar bitta ko‘rinishga keladi: “Tashkent International University” va “Toshkent xalqaro universiteti” */
const MANO: Record<string, string> = {
  tashkent: 'toshkent', uzbekistan: 'ozbekiston', uzbek: 'ozbek', samarkand: 'samarqand', bukhara: 'buhoro', andijan: 'andijon', fergana: 'fargona',
  university: 'universitet', universty: 'universitet', institute: 'institut', academy: 'akademiya', school: 'maktab', branch: 'filial', campus: 'kampus',
  international: 'halqaro', state: 'davlat', national: 'milliy', new: 'yangi', digital: 'raqamli', medical: 'tibbiyot', pedagogical: 'pedagogika', technical: 'tehnika',
  technology: 'tehnologiya', technologies: 'tehnologiya', science: 'fan', sciences: 'fan', business: 'biznes', economics: 'iqtisodiyot', economic: 'iqtisodiyot', economy: 'iqtisodiyot',
  law: 'yuridik', humanities: 'gumanitar', social: 'ijtimoiy', innovation: 'innovatsiya', innovative: 'innovatsiya', chemical: 'kimyo', diplomacy: 'diplomatiya', diplomatic: 'diplomatiya', perfekt: 'perfect',
}
const BOGLOVCHI = /^(va|and|of|the|in|at|shahridagi|shahrida|shahri|shahar|city|nomli)$/
const ozak = (w: string) => MANO[w] ?? w.replace(/(larining|larini|lari|lar|ining|ning)$/, '').replace(/(?<=.{4})i$/, '')
const kalit = (l: string[]) => [...new Set(l.filter((w) => !BOGLOVCHI.test(w)).map(ozak))].map((w) => MANO[w] ?? w)
/** “… nomidagi” dan keyingi qismi: nomi kimga atalgani ko‘pincha yozilmaydi */
const atalgan = (l: string[]) => {
  const i = l.indexOf('nomidagi')
  return i > 0 ? { kim: l.slice(0, i), qolgan: l.slice(i + 1) } : { kim: [], qolgan: l }
}
/** Har bir so‘zga aynan bitta mos so‘z topilsin; 6 harfdan uzun so‘zda bitta harf xatosi kechiriladi */
function tengmi(a: string[], b: string[]): number | null {
  if (a.length !== b.length) return null
  const qoldi = [...b]
  let xato = 0
  for (const w of a.filter((z) => !b.includes(z))) {
    const i = qoldi.findIndex((z) => !a.includes(z) && w.length > 5 && z.length > 5 && birHarf(birXil(w), birXil(z)))
    if (i < 0) return null
    qoldi.splice(i, 1)
    xato++
  }
  return xato <= 2 ? xato : null
}
/** Ro‘yxatdagi nomning o‘zi, lekin inglizcha, imlo xatosi bilan yoki “nomidagi” qismisiz yozilgan. Faqat bitta OTTga to‘liq mos kelsa qaytadi */
function boshqachaYozilgan(nom: string, royxat: string[]): string | null {
  const n = atalgan(soz(nom))
  if (kalit(n.qolgan).length < 2) return null
  const mos = royxat.flatMap((x) => {
    const r = atalgan(soz(x))
    // ikkalasida ham kimning nomi borligi yozilgan bo‘lsa, u ham bir xil bo‘lishi shart
    if (n.kim.length && r.kim.length && tengmi(kalit(n.kim), kalit(r.kim)) === null) return []
    const m = tengmi(kalit(n.qolgan), kalit(r.qolgan))
    return m === null ? [] : [{ x, m: m + (n.kim.length === r.kim.length ? 0 : 0.5) }]
  })
  const eng = Math.min(...mos.map((y) => y.m))
  const l = [...new Set(mos.filter((y) => y.m === eng).map((y) => y.x))]
  return l.length === 1 ? l[0] : null
}

/** Hamma OTT nomida uchraydigan so‘zlar: o‘xshashlikni bildirmaydi */
const UMUMIY = /^(universitet\w*|university|institut\w*|institute|akademiya\w*|academy|davlat|state|nomidagi|named|filial\w*|branch|shahridagi|shahri|shahar|city|toshkent|tashkent|ozbekiston\w*|uzbekistan|respublikasi|republic|milliy|national|xalqaro|halqaro|international|huzuridagi|vazirligi|fakulteti?|oliy|oliygoh\w*|talim|south|north|korea|koreya|russia|rossiya)$/
/** Bitta harf farqi (yetishmagan, ortiqcha yoki almashgan): “iqtisodiot” va “iqtisodiyot” */
function birHarf(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.length === b.length ? a.slice(i + 1) === b.slice(i + 1) : a.length > b.length ? a.slice(i + 1) === b.slice(i) : a.slice(i) === b.slice(i + 1)
}
const birXil = (s: string) => s.replace(/(.)\1/g, '$1') // “innovatsiya” ko‘pincha bitta n bilan yoziladi
const yaqin = (x: string, y: string): boolean => yaqinSoz(birXil(x), birXil(y))
const yaqinSoz = (a: string, b: string) => a === b || (a.length > 4 && b.length > 4 && (a.startsWith(b) || b.startsWith(a))) || (a.length > 5 && b.length > 5 && birHarf(a, b))

/**
 * Ro‘yxatdan topilmagan nomga o‘xshash OTTlar (ko‘pi bilan uchta), masalan “Inha University in Incheon” → “Toshkent shahridagi
 * Inha universiteti”. Kam uchraydigan so‘z ko‘proq hisoblanadi; faqat “pedagogika” kabi ko‘p uchraydigan so‘z mos kelsa, taklif
 * qilinmaydi. Bu faqat taklif: xodim tanlaydi.
 */
export function oxshashOttlar(nom: string, royxat: string[]): string[] {
  const hamma = soz(nom)
  const s = [...new Set(hamma)].filter((w) => w.length > 2 && !UMUMIY.test(w))
  if (!s.length) return []
  const r = royxat.map((x) => ({ x, l: soz(x) }))
  const ogirlik = new Map(s.map((w) => [w, 1 / Math.max(1, r.filter((y) => y.l.some((z) => yaqin(w, z))).length)]))
  const l = r
    .map(({ x, l }) => {
      const mos = s.filter((w) => l.some((z) => yaqin(w, z)))
      // shahri ham mos kelsa, oldinroq turadi
      return { x, soni: mos.length, n: mos.reduce((a, w) => a + ogirlik.get(w)!, 0) + (l.some((z) => UMUMIY.test(z) && z.length > 6 && hamma.includes(z)) ? 0.001 : 0) }
    })
    .filter((y) => y.n > 0.12 || (y.soni > 1 && y.soni * 2 > s.length))
    .sort((a, b) => b.soni - a.soni || b.n - a.n || a.x.length - b.x.length)
  // eng yaxshisidan ancha kam mos kelganlari chalg‘itmasin
  return l.filter((y) => y.soni === l[0].soni).slice(0, 3).map((y) => y.x)
}
