/** Guvohnomaning o‘zbekcha-ruscha ko‘rinishidagi kirillcha ism: tizim taklif qiladi, odam o‘zi tasdiqlaydi. Tasdiqlanmaguncha karta faqat lotincha ism bilan chiqadi */
export type IsmRu = { f: string; i: string; o: string }
type Egasi = { lastName?: string | null; firstName?: string | null; patronymic?: string | null }

const HARF: [RegExp, string][] = [
  [/[‘’ʻʼ'`]/g, '‘'], [/o‘g‘li$/, 'угли'], [/qizi$/, 'кизи'],
  [/sh/g, 'ш'], [/ch/g, 'ч'], [/yo‘/g, 'йу'], [/o‘/g, 'у'], [/g‘/g, 'г'], [/yo/g, 'ё'], [/yu/g, 'ю'], [/ya/g, 'я'], [/ye/g, 'е'], [/ts/g, 'ц'],
  [/(^|[аеёиоуэюяaeiou‘ -])e/g, '$1э'], [/‘/g, ''],
]
const BIR: Record<string, string> = { a: 'а', b: 'б', c: 'к', d: 'д', e: 'е', f: 'ф', g: 'г', h: 'х', i: 'и', j: 'ж', k: 'к', l: 'л', m: 'м', n: 'н', o: 'о', p: 'п', q: 'к', r: 'р', s: 'с', t: 'т', u: 'у', v: 'в', w: 'в', x: 'х', y: 'й', z: 'з' }
const katta = (s: string) => s.replace(/(^|[\s-])(\p{L})/gu, (_, a: string, b: string) => a + b.toLocaleUpperCase('ru')).replace(/ (Угли|Кизи)$/, (x) => x.toLowerCase())

/** Lotincha ismning kirillcha taxminiy yozilishi: Shukurulloxon → Шукуруллохон */
export function kirill(s: string): string {
  const x = HARF.reduce((q, [re, to]) => q.replace(re, to), s.trim().toLowerCase().replace(/\s+/g, ' '))
  return katta([...x].map((h) => BIR[h] ?? h).join(''))
}
export const ismTaklif = (m: Egasi): IsmRu => ({ f: kirill(m.lastName ?? ''), i: kirill(m.firstName ?? ''), o: kirill(m.patronymic ?? '') })
const asl = (m: Egasi) => [m.lastName, m.firstName, m.patronymic].map((x) => (x ?? '').trim()).join('|')

const YAQIN: Record<string, string> = { ё: 'е', э: 'е', ы: 'и', й: 'и', ю: 'у', я: 'а', о: 'а', щ: 'ш', ъ: '', ь: '', х: 'к', ц: 'с', ж: 'з', дж: 'з' }
const suyak = (s: string) => [...s.toLowerCase().replace(/(?:ович|евич|овна|евна|ич| угли| кизи)$/, '').replace(/дж/g, 'ж').replace(/[^а-яё]/g, '')].map((h) => YAQIN[h] ?? h).join('').replace(/(.)\1+/g, '$1')
function masofa(a: string, b: string): number {
  let q = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const y = [i]
    for (let j = 1; j <= b.length; j++) y[j] = Math.min(q[j] + 1, y[j - 1] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    q = y
  }
  return q[b.length]
}
/** Guvohnomaga begona ism yozilmasin: kirillcha yozuv lotinchasiga mos bo‘lishi kerak. Mos kelsa — tozalangan ism, aks holda null */
export function ismTekshir(m: Egasi, x: IsmRu): IsmRu | null {
  const t = ismTaklif(m)
  const r = {} as IsmRu
  for (const k of ['f', 'i', 'o'] as const) {
    const s = String(x[k] ?? '').trim().replace(/\s+/g, ' ')
    if (!t[k] && !s) {
      r[k] = ''
      continue
    }
    if (!/^[А-ЯЁа-яё][А-ЯЁа-яё -]{0,59}$/.test(s)) return null
    const [a, b] = [suyak(s), suyak(t[k])]
    if (masofa(a, b) > Math.max(1, Math.floor(b.length * 0.34))) return null
    r[k] = katta(s.toLowerCase())
  }
  return r
}
/** Bazada: tasdiqlangan ism va u qaysi lotincha ismga tegishli ekani. Guvohnomadagi ism keyin o‘zgarsa, eskisi ishlatilmaydi */
export const ismYozuvi = (m: Egasi, x: IsmRu) => ({ ...x, asl: asl(m) })
export function ismRu(m: Egasi, saqlangan: unknown): IsmRu | null {
  const s = saqlangan as (IsmRu & { asl?: string }) | null | undefined
  return s && typeof s === 'object' && s.asl === asl(m) && typeof s.f === 'string' && typeof s.i === 'string' ? { f: s.f, i: s.i, o: s.o ?? '' } : null
}
