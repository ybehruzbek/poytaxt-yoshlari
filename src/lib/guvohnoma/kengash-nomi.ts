/** Boshlang‘ich tashkilot yoshlar kengashi: asosiy yo‘nalishlar va faoliyat turining to‘liq nomi (server va brauzer) */
export const YONALISHLAR = ['Intellektual loyihalar', 'Besh tashabbus loyihalari', 'Harbiy-vatanparvarlik loyihalari', 'Tadbirkorlik va innovatsion loyihalar', '“Yoshlar daftari” va metsenatlik dasturlari', 'Talaba qizlar', 'Media'] as const

/**
 * Qo‘lda yozilgan yo‘nalish: ortiqcha “yo‘nalishi” va “koordinatori” so‘zlari olinadi (saytda va guvohnomada o‘zi qo‘shiladi),
 * ro‘yxatdagi nomning o‘zi yozilgan bo‘lsa, ro‘yxatdagi yozuvi qaytadi.
 */
export function yonalishNomi(s: string): string {
  // juda uzun matn tahlil qilinmaydi (server band bo‘lib qolmasin): uni uzunlik tekshiruvi rad etadi
  if (s.length > 200) return s
  const t = s.trim().replace(/\s+/g, ' ').replace(/(?:(?:^|[\s,-]+)(?:bosh |bo‘yicha )?(?:yo['`´‘’ʻʼ]?nalish(?:i|lari)?|[ck]oo?rdinator(?:i|lari)?))+$/iu, '').trim()
  const asl = (x: string) => x.toLocaleLowerCase('uz').replace(/[^\p{L}\p{N}]/gu, '')
  return YONALISHLAR.find((y) => asl(y) === asl(t)) ?? t.replace(/^\p{Ll}/u, (c) => c.toLocaleUpperCase('uz'))
}

/**
 * “Menejment” → “Menejment fakulteti”. Xato yozilgan “fakilteti”, “fukulteti”, “faculty” ham shu so‘zga keltiriladi.
 * Ba’zi OTTlarda fakultet o‘rnida oliy maktab yoki maktab bor: ularning oxiriga “fakulteti” qo‘shilmaydi.
 */
export const fakultetNomi = (s: string) => {
  const t = s
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/(?<=\S )f[au][kc][iu]l[a-z]*$/i, 'fakulteti')
    .replace(/(?<=\S )f[au][kc][iu]l[a-z]* fakulteti$/i, 'fakulteti')
    .replace(/(?<=\S (?:maktabi|kafedrasi|bo‘limi)) fakulteti$/i, '')
  return !t || /fakultet|institut|bo‘lim|kafedra|oliy maktab|maktabi$/i.test(t) ? t : `${t} fakulteti`
}
/** Bitta fakultet turlicha yozilgan bo‘lishi mumkin (“Dizayn Fakulteti”, “dizayn  fakulteti”): harf kattaligi va belgilar hisobga olinmaydi */
const kalit = (s: string) => s.toLocaleLowerCase('uz').replace(/[^\p{L}\p{N}]/gu, '').replace(/fakulteti?$/, '')
/** Fakultetlar bo‘yicha guruhlar; nomi — eng ko‘p uchraydigan yozuvi */
export function fakultetGuruhlari<T extends { faculty?: string | null }>(l: T[]): { nom: string; azolar: T[] }[] {
  const g = new Map<string, T[]>()
  for (const o of l) if (o.faculty?.trim()) g.set(kalit(o.faculty), [...(g.get(kalit(o.faculty)) ?? []), o])
  return [...g.values()]
    .map((azolar) => {
      const son = new Map<string, number>()
      for (const o of azolar) son.set(fakultetNomi(o.faculty!), (son.get(fakultetNomi(o.faculty!)) ?? 0) + 1)
      return { nom: [...son].sort((a, b) => b[1] - a[1])[0][0], azolar }
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'uz'))
}
const kichik = (s: string) => s.replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLocaleLowerCase('uz'))

type F = { post: string; place: string; direction?: string | null; faculty?: string | null; unit?: string | null }
/** “Menejment fakulteti talaba qizlar yo‘nalishi koordinatori”; universitet kengashida oldida OTT nomi turadi */
export function toliqNom(o: F): string {
  const y = kichik(o.direction || o.unit || '')
  if (o.post === 'yetakchi') return `${o.place} yoshlar yetakchisi`
  if (o.post === 'yonalish') return `${o.place} ${y} yo‘nalishi koordinatori`
  if (o.post === 'fakultet') return `${fakultetNomi(o.faculty || o.unit || '')} bosh koordinatori`
  if (o.post === 'fakyonalish') return `${o.faculty} ${y} yo‘nalishi koordinatori`
  return `${o.unit ?? ''} hududiy koordinatori`.trim()
}

/** Yoshlar kengashi sahifasidagi kartada: OTT va fakultet nomi sarlavhada turadi, shu sababli takrorlanmaydi */
export const qisqaNom = (o: { post: string; direction?: string | null }) => (o.post === 'fakultet' ? 'Bosh koordinator' : `${o.direction ?? ''} koordinatori`)

/** Bo‘lim sarlavhasi uchun: “Universitet”, “Institut”, “Akademiya”, “Filial” yoki umumiy nom */
export const ottTuri = (nom: string) => (/filial/i.test(nom) ? 'Filial' : /universit(et|y)/i.test(nom) ? 'Universitet' : /institut/i.test(nom) ? 'Institut' : /akademiya/i.test(nom) ? 'Akademiya' : 'Oliy ta’lim tashkiloti')

export { ismShakli } from '../ism'

/** Kurslar: bosqichi bilan yoziladi. Tibbiyotda bakalavriat 6, magistratura 3 yilgacha davom etadi */
const kurslar = (bosqich: string, n: number) => ({ t: bosqich, l: Array.from({ length: n }, (_, i) => `${bosqich}, ${i + 1}-kurs talabasi`) })
export const KURSLAR = [kurslar('Bakalavriat', 6), kurslar('Magistratura', 3)]

/** “Menejment” → “Menejment yo‘nalishi” (bakalavriat) yoki “Menejment mutaxassisligi” (magistratura); qavsli to‘liq nom o‘zgarmaydi */
export const talimNomi = (major?: string | null, course?: string | null) => {
  const m = (major ?? '').trim()
  return !m || /\)$|(yo‘nalishi|mutaxassisligi|sohasi)$/i.test(m) ? m : `${m} ${/^magistr/i.test(course ?? '') ? 'mutaxassisligi' : 'yo‘nalishi'}`
}

/** Ta’lim yo‘nalishi saytda ko‘rinadi: faqat lotin harflari, raqam, qavs, vergul, qo‘shtirnoq va chiziqcha; havola yozib bo‘lmaydi */
export const talimTogri = (s: string) => s.length >= 3 && s.length <= 100 && /^[A-Za-z][A-Za-z0-9‘’“”(), -]*$/.test(s)
