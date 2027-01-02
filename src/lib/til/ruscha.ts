import { LUGAT_ANKETA } from './lugat-anketa'
import { LUGAT_BOT } from './lugat-bot'
import { LUGAT_MENYU } from './lugat-menyu'
import { LUGAT_SAYT } from './lugat-sayt'
import { LUGAT_TADBIR } from './lugat-tadbir'
import { LUGAT_TUZILMA } from './lugat-tuzilma'
import { LUGAT_YETAKCHI } from './lugat-yetakchi'
import { tashkilotRu } from './tashkilot'

/**
 * Ruscha chiqarish: matnlar kod va bazada o‘zbekcha qoladi, chiqish paytida lug‘atdan almashtiriladi (bot — tgchat/api.ts, sahifalar —
 * components/site/Alifbo.tsx). Lug‘atda yo‘q matn o‘zbekcha qoladi, hech narsa buzilmaydi.
 */
type Andoza = { re: RegExp; ru: string; tartib: string[]; n: number }
let aniq: Map<string, string> | null = null
let andozalar: Andoza[] = []

const tekis = (s: string) => s.replace(/[\u2060\u200b\u00ad]/g, '').replace(/č/g, 'ch').replace(/\u2011/g, '-').replace(/[\s\u00a0\u202f]+/g, ' ').trim()
function yukla(): Map<string, string> {
  if (aniq) return aniq
  aniq = new Map()
  andozalar = []
  for (const q of `${LUGAT_BOT}\n${LUGAT_SAYT}\n${LUGAT_TADBIR}\n${LUGAT_MENYU}\n${LUGAT_ANKETA}\n${LUGAT_YETAKCHI}\n${LUGAT_TUZILMA}`.split('\n')) {
    const i = q.indexOf(' => ')
    if (i < 0) continue
    const [uz, ru] = [q.slice(0, i).trim(), q.slice(i + 4).trim()]
    if (!/\{\d\}/.test(uz)) {
      if (!aniq.has(uz)) aniq.set(uz, ru)
      continue
    }
    const tartib: string[] = []
    const re = uz.split(/(\{\d\})/).map((p) => (/^\{\d\}$/.test(p) ? (tartib.push(p[1]), '(.*?)') : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('')
    andozalar.push({ re: new RegExp(`^${re}$`, 'u'), ru, tartib, n: uz.replace(/\{\d\}/g, '').length })
  }
  // aniqrog‘i birinchi: o‘zgarmas qismi uzun andoza oldin sinaladi
  andozalar.sort((a, b) => b.n - a.n)
  return aniq
}

/** 1 мероприятие, 2 мероприятия, 5 мероприятий */
const shakl = (n: number, [bir, ikki, besh]: string[]) => (n % 10 === 1 && n % 100 !== 11 ? bir : [2, 3, 4].includes(n % 10) && ![12, 13, 14].includes(n % 100) ? ikki : besh)

function qator(s: string): string | null {
  const m = yukla()
  const a = m.get(s)
  if (a !== undefined) return a
  for (const x of andozalar) {
    const r = x.re.exec(s)
    if (!r) continue
    const q: Record<string, string> = {}
    x.tartib.forEach((k, i) => (q[k] = r[i + 1]))
    return x.ru.replace(/\{(\d)(?:#([^}]*))?\}/g, (_, k: string, so: string | undefined) => (so ? shakl(Number(q[k]), so.split('|')) : (ruscha(q[k] ?? '') ?? tashkilotRu(q[k] ?? '') ?? q[k] ?? '')))
  }
  return null
}

/** Matnning ruschasi; lug‘atda bo‘lmasa — null. Atrofidagi bo‘sh joylar saqlanadi */
export function ruscha(matn: string): string | null {
  const s = tekis(matn)
  if (!/\p{L}/u.test(s)) return null
  const [, bosh, oxir] = /^(\s*)[\s\S]*?(\s*)$/.exec(matn)!
  let r = qator(s)
  // butun gap topilmasa, gaplarga bo‘linadi: hammasi topilsagina o‘giriladi, yarmi o‘zbekcha matn chiqmaydi
  if (r === null) for (const [bol, ula] of [[/(?<=[.!?]) (?=\p{Lu}|“)/u, ' '], [/, /, ', ']] as const) {
    const l = s.split(bol)
    if (l.length < 2 || r !== null) continue
    const t = l.map(qator)
    if (t.every((x) => x !== null)) r = t.join(ula)
  }
  return r === null ? null : `${bosh}${r}${oxir}`
}

export { tashkilotRu }
