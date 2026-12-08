/**
 * Yangilik matnidagi havolalarni ko'rsatish uchun tayyorlash (bazadagi matn o'zgarmaydi — faqat sahifada).
 *  - kanal tagidagi “Telegram (…) | Instagram (…)” qatorlari → ijtimoiy tarmoq tugmalari (`social-row`)
 *  - ariza shakli, ro'yxatdan o'tish boti, video → xatboshidan keyin kartochka (`link-cards`)
 *  - qolgan havolalar → qisqa yozuv: https://, www., ?… olib tashlanadi; “(manzil)” qavslari olinadi
 */

type N = { type?: string; text?: string; children?: N[]; fields?: { url?: string; [k: string]: unknown }; [k: string]: unknown }

import { linkifyLexical } from '@/lib/havolalar'
import type { Net } from '@/lib/socials'

export type { Net }
export type Card = { kind: 'ariza' | 'bot' | 'video'; title: string; sub: string; url: string }

const NETS: [Net, RegExp][] = [
  ['telegram', /t\.me\//],
  ['instagram', /instagram\.com\//],
  ['facebook', /facebook\.com\//],
  ['youtube', /youtube\.com\/|youtu\.be\//],
]

export function linkKind(url: string): Card['kind'] | null {
  if (/youtu\.be\/|youtube\.com\/watch|instagram\.com\/reel\//.test(url)) return 'video'
  if (/forms\.gle|docs\.google\.com\/forms|tally\.so|shorturl\.at|\/marathon|my\.gov\.uz\/.+\/service\/|edu-action\.uz|el-yurt\.uz|talim-krediti|hackathon\.|ibratfarzandlari/.test(url)) return 'ariza'
  if (/t\.me\/[A-Za-z0-9_]*bot(\?|$)/i.test(url)) return 'bot'
  return null
}

/** https://www.instagram.com/yoshlar.uzb/?x=1 → instagram.com/yoshlar.uzb */
export function shortUrl(url: string, max = 36) {
  const s = url.replace(/^(https?:\/\/|mailto:)(www\.)?/, '').replace(/[?#].*$/, '').replace(/\/+$/, '')
  return s.length > max ? `${s.slice(0, max - 1)}…` : s
}
const host = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').split(/[/?#]/)[0]

const textOf = (n: N): string => (n.type === 'text' ? (n.text ?? '') : (n.children ?? []).map(textOf).join(''))
const isLink = (n: N) => n.type === 'link' || n.type === 'autolink'
const isRawLabel = (label: string, url: string) => /^https?:\/\//.test(label) || label === url.replace(/^https?:\/\//, '')

/** Avvalgi bosqichda URL'ga yopishib qolgan “)|” kabi belgilar */
function cleanUrl(url: string) {
  return url.replace(/[)|\].,;]+$/, '')
}

/** Blok “Telegram (…) | Instagram (…)” qatorimi — tarmoqlar ro'yxatini qaytaradi */
function socialItems(block: N): { net: Net; url: string }[] | null {
  const t = textOf(block)
  if (!/^\s*(Telegram|Instagram|Facebook|YouTube)\s*\(/i.test(t) || !t.includes('|')) return null
  const links = (block.children ?? []).filter(isLink)
  if (!links.length) return null
  const out: { net: Net; url: string }[] = []
  for (const l of links) {
    const url = cleanUrl(l.fields?.url ?? '')
    const net = NETS.find(([, re]) => re.test(url))?.[0]
    if (!net) return null
    out.push({ net, url })
  }
  return out
}

/** Bitta xatboshi ichidagi havolalarni qayta ishlash; kartochkalar alohida qaytadi */
function fixInline(children: N[], cards: Card[], ctx: string): N[] {
  const out: N[] = []
  const seen = new Set<string>()
  for (let i = 0; i < children.length; i++) {
    const c = children[i]
    if (!isLink(c)) {
      out.push({ ...c }) // nusxa: quyida matni o'zgartiriladi, asl ma'lumotga tegilmasin
      continue
    }
    const url = cleanUrl(c.fields?.url ?? '')
    const label = textOf(c).replace(/[)|]+$/, '')
    const prev = out[out.length - 1]
    const next = children[i + 1]
    const inParens = prev?.type === 'text' && /\(\s*$/.test(prev.text ?? '') && next?.type === 'text' && /^\s*\)/.test(next.text ?? '')
    const key = url.replace(/\/$/, '').toLowerCase()
    // “@bot (https://t.me/bot)” — bir manzil ikki marta: ikkinchisi tashlanadi
    if (seen.has(key)) {
      if (inParens) {
        prev.text = prev.text!.replace(/\s*\(\s*$/, '')
        children[i + 1] = { ...next, text: next.text!.replace(/^\s*\)/, '') }
      }
      continue
    }
    seen.add(key)
    const kind = linkKind(url)
    if (kind) {
      const title =
        kind === 'video' ? 'Videoni ko‘rish' : kind === 'bot' ? `@${url.split('/').pop()!.split('?')[0]}` : /ariza/i.test(ctx) ? 'Ariza topshirish' : /ro‘yxat/i.test(ctx) ? 'Ro‘yxatdan o‘tish' : 'Havolani ochish'
      cards.push({ kind, title, sub: kind === 'bot' ? 'Telegram bot' : host(url), url })
    }
    let shown = isRawLabel(label, url) ? shortUrl(url) : label
    if (inParens) {
      children[i + 1] = { ...next, text: next.text!.replace(/^\s*\)/, '') }
      // “… Batafsil (https://…)” → gap oxiridagi 1–3 so'zli yorliqning o'zi havola: “Batafsil ↗”
      const lab = prev.text!.match(/(^|[.!?:]\s+)((?:[\p{L}‘’'-]+\s?){1,3}?)\s*\(\s*$/u)
      if (lab && lab[2].trim().length <= 25) {
        prev.text = prev.text!.slice(0, prev.text!.length - lab[0].length + lab[1].length)
        out.push({ ...c, fields: { ...c.fields, url, arrow: true }, children: [{ ...(c.children?.[0] ?? { type: 'text' }), text: lab[2].trim() }] })
        continue
      }
      // “… (https://…)” → qavslarsiz kichik havola
      prev.text = prev.text!.replace(/\s*\(\s*$/, ' ')
      shown = host(url)
      out.push({ ...c, fields: { ...c.fields, url, pill: true }, children: [{ ...(c.children?.[0] ?? { type: 'text' }), text: shown }] })
      continue
    }
    out.push({ ...c, fields: { ...c.fields, url }, children: [{ ...(c.children?.[0] ?? { type: 'text' }), text: shown }] })
  }
  return out
}

/** Butun xatboshi “Yorliq (manzil)” / “Yorliq — manzil” bo'lsa — kartochkaning o'zi */
function wholeCard(block: N): Card | null {
  const links = (block.children ?? []).filter(isLink)
  if (!links.length) return null
  const url = cleanUrl(links[links.length - 1].fields?.url ?? '')
  const kind = linkKind(url)
  if (!kind) return null
  const rest = (block.children ?? [])
    .filter((c) => !isLink(c))
    .map(textOf)
    .join('')
    .replace(/[()]/g, '')
    .replace(/\s*[—–:-]\s*$/, '')
    .replace(/\s+/g, ' ')
    .trim()
  if (rest.length > 70) return null
  const bot = kind === 'bot' ? `@${url.split('/').pop()!.split('?')[0]}` : null
  return { kind, title: rest || bot || 'Havolani ochish', sub: bot && rest ? bot : kind === 'bot' ? 'Telegram bot' : host(url), url }
}

/** “Temirov.uz (https://t.me/…)” kabi qisqa xatboshi — yorliqning o'zi havola bo'ladi */
function labelLink(block: N): N | null {
  const ch = block.children ?? []
  if (ch.length !== 3 || ch[0].type !== 'text' || !isLink(ch[1]) || ch[2].type !== 'text') return null
  const m = (ch[0].text ?? '').match(/^\s*(.{1,50}?)\s*\(\s*$/)
  if (!m || !/^\s*\)?[.\s]*$/.test(ch[2].text ?? '')) return null
  const url = cleanUrl(ch[1].fields?.url ?? '')
  return { ...block, children: [{ ...ch[1], fields: { ...ch[1].fields, url }, children: [{ ...ch[0], text: m[1] }] }] }
}

export function prepareContent<T>(state: T): T {
  // admin panelda yozilgan oddiy manzillar (https://…, @kanal, sayt.uz) ham sahifada havola bo'lsin
  const s = linkifyLexical(state).state as unknown as { root?: N }
  if (!s?.root?.children) return state
  const out: N[] = []
  let social: { net: Net; url: string }[] | null = null
  const flushSocial = () => {
    if (social?.length) out.push({ type: 'social-row', items: social, version: 1 })
    social = null
  }
  for (const b of s.root.children) {
    // ijtimoiy tarmoqlar: ro'yxat yoki ketma-ket xatboshilar → bitta tugmalar qatori
    const items = b.type === 'list' ? (b.children ?? []).map(socialItems) : [socialItems(b)]
    if (items.length && items.every(Boolean)) {
      social = [...(social ?? []), ...(items.flat() as { net: Net; url: string }[])]
      continue
    }
    flushSocial()
    // “Yorliq (manzil)” xatboshi yoki shunday bandlardan iborat ro'yxat → kartochkalar
    const whole = b.type === 'paragraph' ? [wholeCard(b)] : b.type === 'list' ? (b.children ?? []).map(wholeCard) : []
    if (whole.length && whole.every(Boolean)) {
      const last = out[out.length - 1]
      if (last?.type === 'link-cards') (last.cards as Card[]).push(...(whole as Card[]))
      else out.push({ type: 'link-cards', cards: whole as Card[], version: 1 })
      continue
    }
    const ll = b.type === 'paragraph' ? labelLink(b) : null
    if (ll) {
      out.push(ll)
      continue
    }
    const cards: Card[] = []
    const walk = (n: N): N => {
      if (!n.children) return n
      const hasLink = n.children.some(isLink)
      const children = hasLink ? fixInline([...n.children], cards, textOf(n)) : n.children.map(walk)
      return { ...n, children }
    }
    out.push(walk(b))
    if (cards.length) out.push({ type: 'link-cards', cards, version: 1 })
  }
  flushSocial()
  return { ...s, root: { ...s.root, children: out } } as unknown as T
}
