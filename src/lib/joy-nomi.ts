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
  const m = t.length > 5 ? royxat.filter((x) => mosmi(nom, x)) : []
  const mb = m.filter((x) => !/filial|fakultet|kampus/i.test(x))
  return mb.length === 1 ? mb[0] : m.length === 1 ? m[0] : null
}
