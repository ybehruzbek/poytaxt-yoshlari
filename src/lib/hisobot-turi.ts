import { fakultetGuruhlari, yonalishNomi, YONALISHLAR } from '@/lib/guvohnoma/kengash-nomi'

/** Hisobotning sof qismi: bazaga murojaat yo‘q, testlar ham shuni tekshiradi (tests/hisobot.test.ts) */
export type Koord = { place: string; post: string; direction?: string | null; faculty?: string | null; unit?: string | null; kun?: string | null }
export type Kun = { kun: string; n: number }
export type YonQator = { nom: string; uni: number; fak: number; asosiy: boolean }

export const DAVRLAR = [7, 30, 90] as const
export type Davr = (typeof DAVRLAR)[number]
export const davrOl = (x: unknown): Davr => DAVRLAR.find((d) => String(d) === x) ?? 30

/** Oxirgi `n` kun, bugun bilan birga: eskisidan yangisiga */
export function kunlar(bugun: string, n: number): string[] {
  const t = Date.parse(`${bugun}T00:00:00Z`)
  return Array.from({ length: n }, (_, i) => new Date(t - (n - 1 - i) * 86_400_000).toISOString().slice(0, 10))
}
export function kunlik(sanalar: Kun[], bugun: string, n: number): Kun[] {
  const m = new Map<string, number>()
  for (const x of sanalar) m.set(x.kun, (m.get(x.kun) ?? 0) + x.n)
  return kunlar(bugun, n).map((kun) => ({ kun, n: m.get(kun) ?? 0 }))
}

const kalit = (s: string) => s.toLocaleLowerCase('uz').replace(/[^\p{L}\p{N}]/gu, '')
/** Yo‘nalishlar kesimi: avval yettita asosiy yo‘nalish (koordinatori bo‘lmasa ham), so‘ng yetakchilar qo‘shganlari */
export function yonalishlar(l: Koord[]): YonQator[] {
  const m = new Map<string, YonQator>(YONALISHLAR.map((nom) => [kalit(nom), { nom, uni: 0, fak: 0, asosiy: true }]))
  for (const o of l) {
    if (o.post !== 'yonalish' && o.post !== 'fakyonalish') continue
    const nom = yonalishNomi(o.direction || o.unit || '') || 'Nomi ko‘rsatilmagan'
    const y = m.get(kalit(nom)) ?? { nom, uni: 0, fak: 0, asosiy: false }
    y[o.post === 'yonalish' ? 'uni' : 'fak']++
    m.set(kalit(nom), y)
  }
  const h = [...m.values()]
  return [...h.filter((x) => x.asosiy), ...h.filter((x) => !x.asosiy).sort((a, b) => b.uni + b.fak - a.uni - a.fak || a.nom.localeCompare(b.nom, 'uz'))]
}

export type Tarkib = { yonalish: number; fakultet: number; fakyonalish: number; fakultetlar: number }
/** Bitta OTT koordinatorlari: uch turi va ular qamragan fakultetlar soni */
export const tarkib = (l: Koord[]): Tarkib => ({
  yonalish: l.filter((o) => o.post === 'yonalish').length,
  fakultet: l.filter((o) => o.post === 'fakultet').length,
  fakyonalish: l.filter((o) => o.post === 'fakyonalish').length,
  fakultetlar: fakultetGuruhlari(l.map((o) => ({ faculty: o.post === 'yonalish' ? null : o.faculty || (o.post === 'fakultet' ? o.unit : null) }))).length,
})
export const koordSoni = (t: Tarkib) => t.yonalish + t.fakultet + t.fakyonalish

export const SARA = { azo: 'A’zolar', yangi: 'Davrda qo‘shilgan', kengash: 'Kengash tarkibi', yonalish: 'Yo‘nalish koordinatori', fakultet: 'Fakultet bosh koordinatori', fakyonalish: 'Fakultet yo‘nalish koordinatori', fakultetlar: 'Fakultetlar', ariza: 'Kutayotgan ariza' } as const
export type Sara = keyof typeof SARA
export const isSara = (x: unknown): x is Sara => typeof x === 'string' && Object.hasOwn(SARA, x)
export type OttQator = { ott: string; yetakchi: string; kabinet: boolean } & Tarkib & Record<'azo' | 'yangi' | 'kengash' | 'ariza', number>

/** 12345 → “12 345”, raqam satrda bo‘linmaydi */
export const son = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
/** Grafik o‘qining yuqori chegarasi: yarmi ham butun son chiqadi */
export function chegara(n: number): number {
  if (n <= 2) return 2
  const p = 10 ** Math.floor(Math.log10(n))
  return [1, 1.2, 1.5, 2, 3, 4, 5, 6, 8, 10].map((k) => Math.round(k * p)).find((x) => x >= n && x % 2 === 0) ?? 10 * p
}
