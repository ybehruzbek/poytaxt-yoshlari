/**
 * Oddiy matndagi manzillarni bosiladigan havolaga aylantirish (Lexical `link` tuguni).
 * Telegram'dan olingan yangiliklarda havolalar matn bo'lib qolgan: https://…, @kanal, sayt.uz, e-pochta.
 * - https://… — o'zi;  @nom — t.me/nom (nuqtali @nom — Instagram sahifasi);  sayt.uz — https://sayt.uz;  e-pochta — mailto:
 */

const TLD = 'uz|com|org|net|ru|io|info|gov|edu|me|app|academy'
const RE = new RegExp(
  [
    String.raw`(https?:\/\/[^\s<>“”"]+)`, // 1 — to'liq manzil
    String.raw`([A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,})`, // 2 — e-pochta
    String.raw`(?<![\w.@/])@([A-Za-z][A-Za-z0-9_.]{2,31}[A-Za-z0-9_])`, // 3 — @nom
    String.raw`(?<![\w@/.-])((?:[a-z0-9][a-z0-9-]*\.)+(?:${TLD})(?:\/[^\s<>“”"]*)?)(?![\w-])`, // 4 — sayt.uz
  ].join('|'),
  'g',
)

/** Gap oxiridagi tinish belgisi havolaga kirmaydi */
const trimEnd = (s: string) => s.match(/^(.*?)([.,;:!?)\]’”'»]*)$/s)!.slice(1) as [string, string]

export type Piece = { text: string; url?: string }

export function linkify(text: string): Piece[] {
  const out: Piece[] = []
  let last = 0
  const push = (t: string, url?: string) => {
    if (!t) return
    const prev = out[out.length - 1]
    if (!url && prev && !prev.url) prev.text += t
    else out.push(url ? { text: t, url } : { text: t })
  }
  for (const m of text.matchAll(RE)) {
    const at = m.index!
    let raw = m[0]
    let url: string
    if (m[1] || m[4]) {
      const [core] = trimEnd(raw)
      raw = core
      url = m[1] ? core : `https://${core}`
    } else if (m[2]) url = `mailto:${raw}`
    else {
      const name = m[3].replace(/\.+$/, '')
      raw = `@${name}`
      url = name.includes('.') ? `https://www.instagram.com/${name}/` : `https://t.me/${name}`
    }
    push(text.slice(last, at))
    push(raw, url)
    last = at + raw.length
  }
  push(text.slice(last))
  return out
}

type Node = { type?: string; text?: string; children?: Node[]; [k: string]: unknown }

/**
 * Lexical holatidagi barcha matn tugunlarini ko'rib chiqadi; havola ichidagilarga tegmaydi.
 * Asl obyekt o'zgarmaydi; `n` — qo'shilgan havolalar soni.
 */
export function linkifyLexical<T>(state: T): { state: T; n: number } {
  let n = 0
  const walk = (node: Node): Node => {
    if (!node || typeof node !== 'object' || !Array.isArray(node.children)) return node
    if (node.type === 'link' || node.type === 'autolink') return node
    const children: Node[] = []
    for (const c of node.children) {
      if (c?.type !== 'text' || typeof c.text !== 'string') {
        children.push(walk(c))
        continue
      }
      const pieces = linkify(c.text)
      if (pieces.length === 1 && !pieces[0].url) {
        children.push(c)
        continue
      }
      for (const p of pieces) {
        if (!p.url) children.push({ ...c, text: p.text })
        else {
          n++
          children.push({
            type: 'link',
            format: '',
            indent: 0,
            version: 3,
            direction: 'ltr',
            fields: { url: p.url, newTab: !p.url.startsWith('mailto:'), linkType: 'custom' },
            children: [{ ...c, text: p.text }],
          })
        }
      }
    }
    return { ...node, children }
  }
  const s = state as unknown as { root?: Node }
  if (!s?.root) return { state, n: 0 }
  const root = walk(s.root)
  return { state: (n ? { ...s, root } : s) as unknown as T, n }
}

type Query = (q: string, params?: unknown[]) => Promise<Record<string, unknown>[]>

/** Yangilik matnlari va versiyalaridagi oddiy manzillarni havolaga aylantiradi (migratsiya va `pnpm havolalar` uchun) */
export async function bazadaHavolalar(query: Query, yoz = true) {
  const natija: Record<string, { yozuv: number; havola: number }> = {}
  for (const [table, col] of [
    ['news_locales', 'content'],
    ['_news_v_locales', 'version_content'],
  ]) {
    const rows = await query(`select id, "${col}" as c from "${table}" where "${col}" is not null and "${col}"::text ~ '(https?://|@|\\.(uz|com|org|net|ru))'`)
    const r = (natija[table] = { yozuv: 0, havola: 0 })
    for (const row of rows) {
      const { state, n } = linkifyLexical(row.c)
      if (!n) continue
      if (yoz) await query(`update "${table}" set "${col}" = $1::jsonb where id = $2`, [JSON.stringify(state), row.id])
      r.yozuv++
      r.havola += n
    }
  }
  return natija
}
