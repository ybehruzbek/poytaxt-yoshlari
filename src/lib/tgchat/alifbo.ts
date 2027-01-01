import { toYangiAlifbo } from '@/lib/alifbo'
import { ruscha, tashkilotRu } from '@/lib/til/ruscha'
import type { Til } from '@/lib/til/til'

/**
 * Botdagi hamma yozuv yangi alifboda chiqadi. Kod va bazada matn joriy alifboda qoladi (docs/imlo.md), o‘girish faqat shu yerda,
 * Telegramga yuborish oldidan bajariladi: yangi matn yozganda bu haqda o‘ylash shart emas.
 */
const ASL = '\u2063' // ko‘rinmaydigan belgi: odamning o‘z so‘zi shu ikki belgi orasida o‘zgarmay o‘tadi
/** Odam yozgan xabar boshqa odamga yozilganidek yetib boradi */
export const ozSozi = (s: string) => `${ASL}${s.replaceAll(ASL, '')}${ASL}`

/** Ruscha tanlagan odamga har satr lug‘atdan olinadi; lug‘atda yo‘g‘i yangi alifboda qoladi */
const ogir = (s: string, til: Til) => (til === 'ru' ? s.split('\n').map((q) => ruscha(q) ?? tashkilotRu(q.trim()) ?? toYangiAlifbo(q)).join('\n') : toYangiAlifbo(s))
const oddiy = (s: string, til: Til) => s.split(ASL).map((x, i) => (i % 2 ? x : ogir(x, til))).join('')
/** HTML belgilari va ularning ichidagi havolalar, kod bo‘laklari o‘zgarmaydi */
const html = (s: string, til: Til) => s.split(ASL).map((x, i) => (i % 2 ? x : x.split(/(<code>[\s\S]*?<\/code>|<pre>[\s\S]*?<\/pre>|<[^>]+>)/).map((y, j) => (j % 2 ? y : ogir(y, til))).join(''))).join('')

type Belgi = { offset: number; length: number }
/** Matn qisqargani uchun undagi qalin yoki kod bo‘laklarining o‘rni ham suriladi */
export function belgilarSur<T extends Belgi>(matn: string, l: T[], til: Til = 'uz'): T[] {
  if (til === 'ru') return [] // tarjimada bo‘laklar o‘rni aniq emas
  const orin = (n: number) => toYangiAlifbo(matn.slice(0, n)).length
  return l.map((b) => ({ ...b, offset: orin(b.offset), length: orin(b.offset + b.length) - orin(b.offset) }))
}

const MATN = new Set(['text', 'caption', 'description', 'short_description', 'input_field_placeholder'])
const ICHKI = new Set(['reply_markup', 'inline_keyboard', 'keyboard', 'menu_button', 'commands', 'media'])

/** Sayt sahifasi ham shu tilda ochilsin */
const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
const havola = (u: string) => (SITE && u.startsWith(`${SITE}/uz/`) && !/[?&]til=/.test(u) ? u.replace(/(#.*)?$/, (h) => `${u.includes('?') ? '&' : '?'}til=ru${h}`) : u)

function qiymat(x: unknown, rejim: boolean, til: Til): unknown {
  if (Array.isArray(x)) return x.map((y) => qiymat(y, rejim, til))
  if (!x || typeof x !== 'object') return x
  const r = 'parse_mode' in x || rejim
  return Object.fromEntries(
    Object.entries(x).map(([k, v]) => {
      if (typeof v === 'string' && MATN.has(k)) return [k, r ? html(v, til) : oddiy(v, til)]
      // belgi va tugmalarga parse_mode ta’sir qilmaydi
      if (ICHKI.has(k)) return [k, qiymat(v, false, til)]
      if ((k === 'caption_entities' || k === 'entities') && Array.isArray(v)) return [k, belgilarSur(String((x as Record<string, unknown>)[k === 'entities' ? 'text' : 'caption'] ?? ''), v as Belgi[], til)]
      if (til === 'ru' && k === 'url' && typeof v === 'string') return [k, havola(v)]
      if (til === 'ru' && k === 'web_app' && v && typeof v === 'object') return [k, { ...v, url: havola(String((v as { url?: string }).url)) }]
      return [k, v]
    }),
  )
}

/** Telegramga ketayotgan so‘rovdagi odam ko‘radigan yozuvlarni yangi alifboga yoki u tanlagan tilga o‘giradi */
export function yangiAlifboda<T extends Record<string, unknown> | FormData | undefined>(body: T, til: Til = 'uz'): T {
  if (!body) return body
  if (!(body instanceof FormData)) return qiymat(body, false, til) as T
  const y = new FormData()
  const tekis: Record<string, unknown> = {}
  for (const [k, v] of body.entries()) {
    if (typeof v !== 'string') continue
    tekis[k] = ICHKI.has(k) || k === 'caption_entities' ? JSON.parse(v) : v
  }
  const natija = qiymat(tekis, false, til) as Record<string, unknown>
  for (const [k, v] of body.entries()) {
    if (typeof v !== 'string') y.append(k, v, v.name)
    else y.append(k, typeof natija[k] === 'string' ? (natija[k] as string) : JSON.stringify(natija[k]))
  }
  return y as T
}
