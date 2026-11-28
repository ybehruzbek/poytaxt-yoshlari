/**
 * Telegram posti → sayt yangiligi: matn tozalanadi (emoji, kanal imzosi, heşteglar), yangi alifboga ögiriladi,
 * sarlavha, lid va xatboşilarga ajratiladi; heşteglar — teglarga, mazmuniga qarab turkum aniqlanadi.
 */
import { toJoriyAlifbo } from '@/lib/alifbo'
import { linkifyLexical } from '@/lib/havolalar'

import type { TgPost } from './channel'

export type Block = { p: string } | { h2: string } | { ul: string[] }
export type NewsCategory = 'kengash' | 'boshlangich' | 'imkoniyat' | 'tadbir'
export type NewsKind = 'yangilik' | 'elon' | 'tadbir' | 'tabrik' | 'skip'
export type Draft = {
  kind?: NewsKind
  eventDate?: string
  eventPlace?: string
  title: string
  excerpt: string
  blocks: Block[]
  tags: string[]
  category: NewsCategory
  caption?: string
  /** videoli post bölsa ham saytga olinsin (muqova surati bilan) — faqat qölda tasdiqlangan maqolalar uçun */
  video?: boolean
}

/** Kanal imzosi, obuna çaqiriqlari va texnik qatorlar */
const FOOTER = [
  /kuzati(sh|ş)(da)?\s*davom/i,
  /bizning sahifalarimiz/i,
  /ijtimoiy tarmoqlar(imiz)?ni kuzatib/i,
  /^(telegram|instagram|facebook|you\s?tube|youtube|x\.com)(\s*[|,]\s*(telegram|instagram|facebook|you\s?tube|youtube|x\.com))*$/i,
  /^@poytaxtyoshlari_yi$/i,
  /pinned a (photo|video|message)/i,
  /^bo(sh|ş)qa yangiliklar/i,
  /^(1|2|3)\s*(telegram|instagram|facebook)/i,
  /^kanalga obuna/i,
  /^temirov\.uz$/i,
]

/** Teg bölmaydigan umumiy heşteglar */
const SKIP_TAGS = new Set(
  ['poytaxt_yoshlari', 'poyaxt_yoshlari', 'poytaxtyoshlari', 'yoshlarittifoqi', 'yoshlar_ittifoqi', 'elon', 'foydali', 'tabrik', 'poytaxt'].map(
    (s) => s.toLowerCase(),
  ),
)

const EMOJI = /[\p{Extended_Pictographic}\u{FE0F}\u{FE0E}\u{20E3}\u{200D}\u{1F1E6}-\u{1F1FF}\u{1F3FB}-\u{1F3FF}\u{2B1B}\u{2B1C}\u{25AA}-\u{25FE}\u{23FA}]/gu
const startsWithMark = (l: string) => /^[\p{Extended_Pictographic}\u{2022}\-–—▪•►✔✅☑]/u.test(l)

/** Heşteg → teg: TDIU_yoshlari → “TDIU yoşlari”, AjdodlarIzidan → “Ajdodlar izidan” */
function tagFrom(h: string): string | null {
  const raw = h.replace(/^#/, '')
  if (SKIP_TAGS.has(raw.toLowerCase()) || raw.length < 3) return null
  const spaced = raw
    .replace(/_/g, ' ')
    .replace(/(\p{Ll})(\p{Lu})/gu, '$1 $2')
    .trim()
  const words = spaced.split(/\s+/)
  const t = words.map((w, i) => (i === 0 || /^\p{Lu}{2,}$/u.test(w) ? w : w.toLowerCase())).join(' ')
  return toJoriyAlifbo(t.charAt(0).toUpperCase() + t.slice(1))
}

const clip = (s: string, n: number) => {
  if (s.length <= n) return s
  const cut = s.slice(0, n)
  return cut.slice(0, cut.lastIndexOf(' ') > n * 0.6 ? cut.lastIndexOf(' ') : n).replace(/[,;:\s–-]+$/, '') + '…'
}

/** Matnni gaplarga ajratiş (qisqartmalarni buzmasdan oddiy usulda) */
/** Havola va sayt nomlaridagi nuqta (t.me, yoshlar.gov.uz) gap oxiri emas — bo'lishdan oldin yashiriladi */
const DOT = '\u0000'
const sentences = (s: string) => {
  const safe = s.replace(/https?:\/\/\S+|\b[\w-]+(?:\.[\w-]+)+\/\S*|\b[a-z0-9-]+\.(?:uz|com|org|net|ru|me|io)\b/gi, (m) => m.replace(/\./g, DOT))
  return (safe.match(/[^.!?…]+(?:[.!?…]+|$)/g)?.map((x) => x.trim()).filter(Boolean) ?? [safe]).map((x) => x.replaceAll(DOT, '.'))
}

const fix = (s: string) =>
  toJoriyAlifbo(
    s
      .replace(EMOJI, ' ')
      .replace(/"([^"\n]{1,200})"/g, '“$1”')
      .replace(/[ \t]{2,}/g, ' ')
      .replace(/\s+([,.!?;:])/g, '$1')
      .trim(),
  )

function category(text: string, tags: string[]): NewsCategory {
  const t = (text + ' ' + tags.join(' ')).toLowerCase()
  if (/(ariza(lar)? (qabul|topshir)|ro‘yxatdan o‘t|qabul qilinadi|grant|stipendiya|bepul kurs|vakansiya|ishtirok etish uchun|shtirok etish istagi|muddati|havola orqali)/.test(t))
    return 'imkoniyat'
  if (/(boshlang‘ich tashkilot|universitet|instituti|akademiyasi|yoshlari\b|\bott\b|talabalar)/.test(t)) return 'boshlangich'
  if (/(festival|musobaqa|konsert|sayohat|turnir|zakovat|viktorina|kvest|forum|marafon|bellashuv)/.test(t)) return 'tadbir'
  return 'kengash'
}

const MONTHS = ['yanvar', 'fevral', 'mart', 'aprel', 'may', 'iyun', 'iyul', 'avgust', 'sentabr', 'oktabr', 'noyabr', 'dekabr']
const EVENT_WORDS = /(simpozium|forum|uchrashuv|festival|konsert|tadbir|seminar|trening|kvest|marafon|kecha|kecha|shou|ko‘rgazma|ko‘rgazma|ekskursiya|sayohat|bayram|turnir|musobaqa|kubogi)/
const FUTURE = /(bo‘lib o‘tadi|o‘tkaziladi|o‘tadi\b|tashrif buyurmoqda|taklif etamiz|taklif qilamiz|kutamiz|kutib qolamiz|ishtirok eting|qatnashing|kelasiz|boshlanadi|kutyapmiz)/
const CALL = /(tanlov(i|iga|ga)? (start|e’lon qilin|boshlan)|tanlov(da|ga)? (ishtirok|qatnash)|tanlov talablari|ro‘yxatdan o‘t|ariza(lar)? (qabul|topshir|yubor)|qabul qilinadi|sinov testlari?|testlar(ni)? taqdim|bepul kurs|kursiga ro‘yxat|grant(ga|iga)? (ariza|tanlov)|grant tanlovi|stipendiya(ga|siga)? (ariza|tanlov)|vakansiya|chellenj(ga|da)? (qatnash|qo‘shiling))/

/**
 * Post turi: kelgusi tadbir (aniq sana posted sanasidan keyin, tadbir sözi va kelasi zamon), eʼlon (tanlov,
 * röyxatdan ötiş, ariza, kurs, test) yoki oddiy yangilik. Tadbir uçun sana va joy ham aniqlanadi.
 */
export function classify(text: string, postDate: string, cat: NewsCategory): Pick<Draft, 'kind' | 'eventDate' | 'eventPlace'> {
  const t = text.toLocaleLowerCase('uz')
  const DATE = `(\\d{1,2})(?:\\s*[–-]\\s*\\d{1,2})?\\s*-?\\s*(${MONTHS.join('|')})`
  // “Sana: 15-noyabr” qatori bölsa — şu, aks holda matndagi birinçi sana
  const m = t.match(new RegExp(`sana:?\\s*${DATE}`)) ?? t.match(new RegExp(DATE))
  if (m && postDate && EVENT_WORDS.test(t) && FUTURE.test(t)) {
    const posted = new Date(postDate)
    const mon = MONTHS.indexOf(m[2])
    let year = posted.getUTCFullYear()
    if (mon < posted.getUTCMonth() - 1) year++
    const time = t.match(/soat:?\s*(\d{1,2})[:.](\d{2})/) ?? t.match(/\b(\d{1,2}):(\d{2})\b/)
    const hh = time ? Number(time[1]) : 10
    const mm = time ? Number(time[2]) : 0
    // Toşkent vaqti (UTC+5)
    const when = new Date(Date.UTC(year, mon, Number(m[1]), hh - 5, mm))
    if (when.getTime() >= posted.getTime() - 86400000) {
      const labeled = text.match(/manzil:?[ \t]*([^\n!?]{3,120})/i)?.[1]?.replace(/\.$/, '')
      const found = text.match(/([\p{Lu}“][^.!?\n:]{2,80}?(?:saroyi|markazi|universiteti|instituti|akademiyasi|zali|oromgohi|parki|muzeyi|teatri|kutubxonasi|majmuasi|arenasi)(?:da|ida|dagi)?)/u)?.[1]
      const place = (labeled ?? found)
        ?.replace(/\s*\(https?:[^)]*\)/g, '')
        .replace(/^toshkent shahridagi,?\s*/i, '')
        .replace(/(i)(?:da|dagi)$/, '$1')
        .replace(/(?:da|dagi)$/, '')
        .trim()
      return { kind: 'tadbir', eventDate: when.toISOString(), eventPlace: place }
    }
  }
  void cat
  if (CALL.test(t)) return { kind: 'elon' }
  return { kind: 'yangilik' }
}

/**
 * Saytga olinmaydigan yoki tabrik bölgan postlar — kanalning asl matnidan (heşteglar bilan) aniqlanadi.
 * Qoidalar qölda belgilangan 519 ta post asosida tuzilgan va sinalgan (scripts/eval-classify.ts).
 */
const N = (s: string) =>
  s
    .toLocaleLowerCase('uz')
    .replace(/[ʻ‘’`ʼ']/g, '')
    .replace(/o‘|oʻ/g, 'o')
    .replace(/ö/g, 'o')
    .replace(/ğ/g, 'g')
    .replace(/ş/g, 'sh')
    .replace(/ç/g, 'ch')

/** Voqea haqidagi xabar belgilari: bular bölsa — post yangilik, tabrik emas */
const REPORT = /(bolib otdi|otkazildi|tashkil etildi|taqdirlandi|saylandi|tayinlandi|golib boldi|golib chiqdi|qolga kiritdi|egalladi|ishtirok etdi|uchrashdi|uchrashuv otkazdi|tantanali topshirildi|sohibi boldi|yakuniga yetdi|yakunlandi|natijalari|reytingi|top-?10)/

const SKIP_RULES: [RegExp, string][] = [
  // şaxsiy tuğilgan kun tabriklari — saytga olinmaydi (tarixiy siymolar yubileyi bundan mustasno)
  [/(tavallud kun|tugilgan kun|tavallud ayyom|yoshga tolgan)(?![\s\S]*(yilligi|yubiley))/, 'tug‘ilgan kun'],
  // “Yoşlar ovozi” gazetasi dayjestlari va haftalik dayjestlar
  [/(yoshlarovozigazetasi|yoshlar ovozi gazetasi|dayjest|haftaning muhim voqealari)/, 'dayjest'],
  // “Zakovat” onlayn viktorinasining savol-javob postlari
  [/(^|\n)\W*\d{1,3}\s*-?\s*savol\b|savolining javobi|savol(ining)? goliblari? aniqlandi|savol golibi/, 'viktorina savoli'],
  // jonli efir eslatmalari
  [/(#live\b|jonli efir|efirga ulaning|live eslatma)/, 'jonli efir'],
  // “bilasizmi”, “fakt” turidagi postlar
  [/(#fakt\b|#bilasizmi|^\W*bilasizmi\??|qiziqarli fakt)/, 'fakt'],
  // obunaçilarni jalb qiluvçi postlar: sörovnoma, izoh, obuna, ovoz beriş, savol-javob
  [/(izohlarda|izohda yozing|sorovnoma boshlandi|instagram sahifamizda|obuna boling|ovoz bering|qollab-quvvatlaymiz!|taassurotlaringiz|qaysi [^.?!\n]{0,60}tahsil olasiz)/, 'jalb qiluvchi post'],
]

/** Xotira va bayram kunlari (tarixiy siymolar yubileyi, davlat bayramlari, kasb kunlari) */
const MEMORIAL = /(tavallud(ining|iga) \d+[^\n]{0,12}(yilligi|yil toldi)|(^|\n)\W*(bugun,?\s*)?\d{1,2}\s*-?\s*(yanvar|fevral|mart|aprel|may|iyun|iyul|avgust|sentabr|sentyabr|oktabr|noyabr|dekabr)\s*[-—–]|oquv yili muborak|xotira va qadrlash kuni|mustaqillik kuni|bayrami muborak)/

/** Eʼlon belgilari (sanasi aniq tadbir topilmaganda) */
const ELON = /(diqqatiga|diqqat,|taklif (etamiz|qilamiz)|barchangizni [^.!\n]{0,40}taklif|sayohat(i|iga|imiz)\b|imkoniyati!|qatnashing|ishtirok eting|yuting|royxatdan oting|royxatdan otish|davom etmoqda!|uchun muhim savol|chellenj|challenge)/

const TABRIK = /(chin dildan tabriklaymiz|tabriklaymiz|tabriklayman|tabriklab qolamiz|muborak bolsin|muborakbod etamiz|bayrami(ngiz)? muborak|bayrami bilan tabrik|kuni bilan tabrik|kuni muborak|hayiti muborak|qutlaymiz)/

/** Kanal imzosi, heşteg, havola va taşkilot nomi olib taşlangandan keyin qolgan mazmun uzunligi */
const substance = (t: string) =>
  t
    .replace(/#[\p{L}\p{N}_]+/gu, ' ')
    .replace(/https?:\/\/\S+|\(https?:[^)]*\)/g, ' ')
    .replace(/ozbekiston yoshlar ittifoqi( toshkent shahar( hududiy)? kengashi)?/g, ' ')
    .replace(/(bizni kuzatishda davom eting|bizning sahifalarimiz)[\s\S]*$/, ' ')
    .replace(/telegram|instagram|facebook|youtube|you tube/g, ' ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim().length

/** Asl matndan oldindan aniqlanadigan tur (skip yoki tabrik); aniqlanmasa — null */
export function preClassify(text: string): { kind: 'skip' | 'tabrik'; why: string } | null {
  const t = N(text)
  for (const [re, why] of SKIP_RULES) if (re.test(t)) return { kind: 'skip', why }
  // faqat havola yoki taşkilot nomidan iborat qayta joylaş
  if (substance(t) < 70) return { kind: 'skip', why: 'mazmunsiz' }
  // ritorik savol yoki iqtibos bilan boşlanadigan motivatsion post (voqea haqida emas)
  const first = t.replace(/^[^\p{L}\p{N}“"]+/u, '').split('\n')[0]
  if (/\?\s*$/.test(first) && !REPORT.test(t) && !/(royxat|ariza|qabul|tanlov|sana:|manzil:)/.test(t)) return { kind: 'skip', why: 'ritorik savol' }
  // bayram sanasi tilga olingan bölsa ham, tanlov, röyxat yoki tadbir eʼloni — tabrik emas
  const callish = /(tanlov|royxat|ariza|qabul qilinadi|sana:|manzil:|konsert|festival|forum|seminar|musobaqa|ishtirok eting|taklif (etamiz|qilamiz)|qatnashing|yuboring|joylang|kutib qolamiz|otkazib yubormang)/.test(t)
  if ((TABRIK.test(t) || MEMORIAL.test(t)) && !REPORT.test(t) && !callish) return { kind: 'tabrik', why: 'tabrik' }
  return null
}

/** Sanasi aniq tadbir bölmagan, lekin eʼlon belgisi bor post */
export const looksLikeElon = (text: string) => ELON.test(N(text))

/** Postni yangilik qoralamasiga aylantiradi; mazmuni yetarli bölmasa — null */
export function postToDraft(post: TgPost): Draft | null {
  const tags: string[] = []
  for (const h of post.text.match(/#[\p{L}\p{N}_]+/gu) ?? []) {
    const t = tagFrom(h)
    if (t && !tags.some((x) => x.toLowerCase() === t.toLowerCase())) tags.push(t)
  }

  // qatorlar: kanal imzosi va heşteg qatorlari olib taşlanadi
  const lines = post.text
    .replace(/#[\p{L}\p{N}_]+/gu, '')
    .split('\n')
    .map((l) => ({ raw: l.trim(), mark: startsWithMark(l.trim()) }))
    .map((l) => ({ ...l, txt: fix(l.raw) }))
    .filter((l) => !FOOTER.some((re) => re.test(l.txt) || re.test(l.raw.replace(EMOJI, '').trim())))

  // xatboşilar: böş qator bilan ajratilgan guruhlar
  const groups: Array<typeof lines> = [[]]
  for (const l of lines) {
    if (!l.txt) {
      if (groups[groups.length - 1].length) groups.push([])
    } else groups[groups.length - 1].push(l)
  }
  const paras = groups.filter((g) => g.length)
  const plain = paras.map((g) => g.map((l) => l.txt).join(' ')).join(' ')
  if (plain.replace(/\s/g, '').length < 40) return null

  // sarlavha: birinçi gap (juda qisqa bölsa — keyingisi bilan)
  const firstPara = paras[0].map((l) => l.txt).join(' ')
  const ss = sentences(firstPara)
  let title = ss[0] ?? firstPara
  let used = 1
  if (title.length < 25 && ss[1]) {
    title = `${title} ${ss[1]}`
    used = 2
  }
  const noUrl = (x: string) => x.replace(/\s*\(https?:[^)]*\)?/g, '').replace(/https?:\/\/\S+/g, '').trim()
  title = clip(noUrl(title).replace(/[.:;,]+$/, '').replace(/^[!?.\s]+/, ''), 140)
  const restFirst = ss.slice(used).join(' ').trim()

  // matn bloklari
  const blocks: Block[] = []
  if (restFirst) blocks.push({ p: restFirst })
  for (const g of paras.slice(1)) {
    const items = g.map((l) => l.txt).filter(Boolean)
    // bir nechta qisqa, belgi bilan boşlanğan qatorlar — röyxat
    if (items.length >= 2 && g.every((l) => l.mark) && items.every((x) => x.length < 220)) {
      blocks.push({ ul: items.map((x) => x.replace(/^[-–—•▪]\s*/, '')) })
    } else blocks.push({ p: items.join(' ') })
  }

  // lid: birinçi xatboşi (qisqa bölsa matndan olinadi, takrorlanmasin)
  let excerpt = title
  const first = blocks[0]
  if (first && 'p' in first) {
    if (first.p.length <= 300 && !/https?:/.test(first.p)) {
      excerpt = first.p
      blocks.shift()
    } else excerpt = clip(first.p.replace(/\s*\(https?:[^)]*\)?/g, ''), 280)
  }

  const cat = category(plain, tags)
  if (!excerpt.trim()) excerpt = title
  const pre = preClassify(post.text)
  let kind: Pick<Draft, 'kind' | 'eventDate' | 'eventPlace'> = pre
    ? { kind: pre.kind }
    : classify(lines.map((l) => l.txt).join('\n'), post.date, cat)
  if (kind.kind === 'yangilik' && !REPORT.test(N(post.text)) && looksLikeElon(post.text)) kind = { kind: 'elon' }
  return { title, excerpt, blocks, tags: tags.slice(0, 6), category: cat, ...kind }
}

/** Lexical (Payload richText) JSON */
export function blocksToLexical(blocks: Block[]) {
  // matndagi manzillar (https://…, @kanal, sayt.uz) — bosiladigan havola
  return linkifyLexical(plainLexical(blocks)).state
}

function plainLexical(blocks: Block[]) {
  const base = { format: '' as const, indent: 0, version: 1, direction: 'ltr' as const }
  const text = (t: string) => ({ type: 'text', text: t, format: 0, style: '', mode: 'normal' as const, detail: 0, version: 1 })
  return {
    root: {
      type: 'root',
      ...base,
      children: blocks.map((b) =>
        'h2' in b
          ? { type: 'heading', tag: 'h2', ...base, children: [text(b.h2)] }
          : 'ul' in b
            ? {
                type: 'list',
                listType: 'bullet',
                start: 1,
                tag: 'ul',
                ...base,
                children: b.ul.map((t, i) => ({ type: 'listitem', value: i + 1, ...base, children: [text(t)] })),
              }
            : { type: 'paragraph', ...base, textFormat: 0, textStyle: '', children: [text(b.p)] },
      ),
    },
  }
}
