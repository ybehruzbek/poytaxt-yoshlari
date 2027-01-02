import 'server-only'

import { tugJoyMatni } from '@/lib/tug-joy'
import type { Where } from 'payload'

import { suratYopiqmi } from '@/lib/guvohnoma/surat-cheklov'
import { type Daraja, darajaNomi, FUQAROLIK, guvohnomaHolati, type Holat, isDaraja } from '@/lib/guvohnoma/daraja'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { isLavozim, LAVOZIMLAR, type Lavozim, lavozim, tasdiqTosigi, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { getVolDirs } from '@/lib/cms/imkoniyatlar'
import { isVolDaraja, type Soat, type VolDaraja, yetishmaydi } from '@/lib/guvohnoma/volontyor-daraja'
import { yutuqIzohi, yutuqTuriNomi } from '@/lib/kabinet/yutuq-turi'
import { ottlarRoyxati } from '@/lib/guvohnoma/ottlar'
import { oxshashOttlar } from '@/lib/joy-nomi'
import { DAVO } from '@/lib/tgchat/faoliyat'
import { malumotOl, type TahrirMalumot, volMalumoti } from '@/lib/guvohnoma/tahrir-matn'
import { volRadSabablari } from '@/lib/guvohnoma/volontyor-rad'
import { JOYI_TOGRI, radSabablari, ROYXATSIZ, TUZATISH } from '@/lib/guvohnoma/takror'
import { bugunSana, nuqtali, rahbarMuddati, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { birOdam } from '@/lib/guvohnoma/shaxs-kaliti'
import { amaldagi, amaldagiYetakchi, kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { getOtts } from '@/lib/cms/biz'
import { isBand, isJins, bandNomi, jinsNomi } from '@/lib/shaxs'
import { qidiruvMatni, telefonKorinish } from '@/lib/telefon'
import { type IjroBlokM, ijroMalumoti } from './ijro'
import { ottFakultetlari } from '@/lib/yetakchi/tuzatish'
import { rahbarMalumoti } from '@/lib/guvohnoma/rahbar-tahrir'
import type { RahbarTahrirM } from '@/components/boshqaruv/inbox/RahbarTahrir'
import type { Achievement, Appeal, AppealFile, LevelRequest, TgChat, Membership, MembershipPhoto, Officer, TextError, Volunteer } from '@/payload-types'

import { getPayloadClient } from './auth'
import { APPEAL_TYPE, type InboxKind, type InboxSlug, type Tone } from './inbox-config'
import { kunOldin, qisqaVaqt, sanaVaqt } from './vaqt'
import { type JurnalQator, tarix } from './jurnal'

export const INBOX_PER_PAGE = 25

/** Xodim qarorini kutayotgan holatlar: ro‘yxatning sukutdagi varag‘i, yon menyu va bosh sahifadagi sonlar shundan olinadi */
export const kutayotgan = (slug: InboxSlug): string[] => (slug === 'memberships' ? ['tekshir'] : slug === 'appeals' ? ['yangi', 'jarayonda'] : ['yangi'])
/**
 * Navbat sharti. Murojaat yopilguncha navbatda turadi: faqat yetakchi ijrosida va muddati o‘tmagani sanalmaydi.
 * A’zolikdagi “yangi” — 2026-yil 24-dekabrgacha eski shaklda berilgan arizalar: ular bo‘yicha qaror kutilmaydi.
 */
export function kutSharti(slug: InboxSlug): Where {
  // koordinator arizasi Kengashga faqat yetakchi ko‘rgandan keyin keladi; yetakchisi yo‘q OTTlarniki alohida varaqda turadi
  if (slug === 'officers') return { and: [{ status: { in: kutayotgan(slug) } }, { or: [{ post: { not_in: [...YETAKCHI_KORADI] } }, { leaderReview: { exists: true } }] }] }
  if (slug !== 'appeals') return { status: { in: kutayotgan(slug) } }
  return { or: [{ status: { equals: 'yangi' } }, { and: [{ status: { equals: 'jarayonda' } }, { or: [{ ijro: { exists: false } }, { ijro: { equals: 'natija' } }, { and: [{ ijro: { equals: 'yetakchida' } }, { ijroMuddat: { less_than: bugunSana() } }] }] }] }] }
}

/** Amaldagi, lekin 30 kun ichida tugaydigan guvohnomalar */
const muddatSharti = (): Where => ({ and: [{ status: { equals: 'qabul' } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }, { certValidUntil: { greater_than_equal: bugunSana() } }, { certValidUntil: { less_than_equal: uzaytirishKuni() } }] })

/** `kun` — necha kundan beri qaror kutmoqda; `guv` — guvohnoma berilgan (holati birdaniga o‘zgartirilmaydi) */
export type InboxRow = { id: number; title: string; sub: string; when: string; status: string; tag?: { t: string; tone: Tone }; kun: number; guv: boolean; yetakchi?: boolean; /** OTT yetakchisining javobi */ korik?: 'ha' | 'yoq' | 'kim' }
export type Field = { t: string; v: string; href?: string; copy?: boolean }
export type InboxItem = {
  id: number
  slug: InboxSlug
  title: string
  created: string
  status: string
  note: string | null // null — bu turda ichki izoh maydoni yöq
  tag?: { t: string; tone: Tone }
  fields: Field[]
  /** Qaysi xodim qachon qanday qaror qilgani */
  tarix: JurnalQator[]
  body?: { t: string; v: string }
  textError?: { text: string; context: string; comment: string; page: string }
  file?: { name: string; url: string; size: string; mime: string }
  guvohnoma?: Guvohnoma
  rahbar?: Rahbar
  bosqich?: BosqichArizasi
  takror?: TakrorArizasi
  suhbat?: { id: number; kim: string }
  ijro?: IjroBlokM
  shaxs?: { jins: string; band: string }
  /** Telegrami tasdiqlangan volontyor: qabul xabari qachon yuborilgan */
  volontyor?: { yuborilgan: string | null }
  /** rad etishda tanlanadigan sabablar (volontyorlik) */
  radSabablari?: string[]
  volGuvohnoma?: VolGuvohnoma
  /** Yutuq: rad sababi, qaror sanasi va shu dalilni yuborgan boshqa odamlar */
  yutuq?: { sabab: string; qaror: string; takror: { id: number; ism: string; nima: string; ozgarish: string }[] }
}
/** Yetakchi yoki koordinator: tasdiqlash uchun ma’lumot va berilgan guvohnoma */
export type Rahbar = {
  post: string
  raqam: string | null
  holat: Holat | null
  bekor: boolean
  sahifa: string | null // shaxsiy havola faqat administratorga beriladi
  tekshiruv: string
  surat: string | null
  suratId: number | null
  suratYopiq: boolean
  sahifaSurati: string | null // yetakchi qo‘ygan ijodiy surat
  /** Qaror uchun kerak bo‘ladigan ma’lumot: ariza boshida ko‘rinadi */
  qisqa: Field[]
  /** guvohnomani hozir berib bo‘lmaslik sababi: yetakchi tasdiqlamagan */
  tosiq: string | null
  yetakchi: boolean
  sana: string
  sanaNomi: string
  birlik: string // xodim ko‘rib turgan yo‘nalish yoki fakultet: tasdiqda shu o‘zgarmagani tekshiriladi
  muddat: string
  kabinet: { berilgan: string | null; ozi: boolean } | null // amaldagi yetakchi (faqat administratorga)
  ogoh: string[]
  tahrir: RahbarTahrirM | null // administrator ma’lumotni tuzata oladi
}
/** Avval guvohnoma olgan bo‘lishi mumkin bo‘lgan odamning arizasi: ikkala yozuvni solishtirish */
/** `yolgiz` — o‘xshash a’zo yo‘q, faqat ariza ma’lumoti tekshiriladi */
export type TakrorArizasi = { sabab: string; /** rad etish sabablari, birinchisi tekshiruv topgani */ radSabablari: string[]; yolgiz: boolean; tuzatish: boolean; raqam: string; amalda: boolean; qatorlar: { t: string; eski: string; yangi: string }[]; suratEski: string | null; suratYangi: string | null; /** guvohnomadan oldin tuzatish; a’zoning o‘z so‘rovida — yo‘q */ tahrir: { asl: TahrirMalumot; ottlar: { hudud: string; ott: string[] }[]; joy: { takliflar: string[]; ogoh: string } | null } | null }
/** A’zolik bosqichiga ariza: Kengash qarori uchun ma’lumot */
export type BosqichArizasi = { azo: number | null; bosqich: Daraja; fayllar: { name: string; url: string }[]; sabab: string; /** yetakchi tavsiya bermagan bo‘lsa, yozgan sababi: rad etishda shu tayyor turadi */ yetakchiIzohi: string }
/** A’zolik guvohnomasi: bosqich, holat va a’zoga beriladigan havola */
/** Volontyor guvohnomasi: `kam` — yetishmayotgan ma’lumotlar, `raqam` bo‘lmasa hali berilmagan */
export type VolGuvohnoma = { /** guvohnomasi bor va bekor qilinmagan: shaxsiy ma’lumoti tuzatiladi */ tahrir: { asl: TahrirMalumot; ottlar: { hudud: string; ott: string[] }[] } | null; kam: string[]; surat: string | null; suratId: number | null; suratYopiq: boolean; raqam: string; holat: Holat | null; level: VolDaraja; direction: string; team: string; yonalishlar: string[]; soatlar: Soat[]; berilgan: string; muddat: string; /** shaxsiy havola faqat administratorga beriladi */ sahifa: string | null; tekshiruv: string; bugun: string }
export type Guvohnoma = { malumot: TahrirMalumot; ottlar: { hudud: string; ott: string[] }[]; raqam: string; daraja: Daraja; holat: Holat; bekor: boolean; sahifa: string | null; tekshiruv: string; surat: string | null; suratId: number | null; /** talabga mos bo‘lmagan surat takroran qo‘yilgani uchun yuklash yopilgan */ suratYopiq: boolean }

/** Shu odamga surat yuklash yopilganmi */
const yopiqmi = async (c: number | { id: number } | null | undefined) => !!c && (await suratYopiqmi(typeof c === 'object' ? c.id : c))

const SEARCH: Record<InboxSlug, string[]> = {
  appeals: ['name', 'phone', 'email', 'message', 'tgChat.phone', 'tgChat.username'],
  memberships: ['name', 'phone', 'place', 'certNo', 'tgChat.phone', 'tgChat.username'],
  officers: ['name', 'phone', 'place', 'unit', 'certNo', 'tgChat.phone', 'tgChat.username'],
  'level-requests': ['name', 'place', 'text'],
  volunteers: ['name', 'phone', 'dirs', 'tgChat.phone', 'tgChat.username'],
  achievements: ['name', 'title', 'chat.phone', 'chat.username'],
  'text-errors': ['text', 'page', 'comment'],
}

const oneLine = (s: unknown, n = 140) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n)
/**
 * Matn xatosi yuborilgan sahifa manzili saytga kirgan foydalanuvçidan keladi — faqat saytning içki yöli qoldiriladi
 * (“javascript:” yoki boşqa domenga havola xodim bosganda işlab ketmasin)
 */
const safePath = (raw: string) => {
  try {
    const u = new URL(raw, 'http://x.local')
    return u.pathname.startsWith('/') && !u.pathname.startsWith('//') ? `${u.pathname}${u.search}` : '/'
  } catch {
    return '/'
  }
}
const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`
const kb = (b?: number | null) => (!b ? '' : b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`)

function toRow(slug: InboxSlug, d: Record<string, unknown>): InboxRow {
  const status = String(d.status ?? 'yangi')
  const base = { id: d.id as number, when: qisqaVaqt(d.createdAt as string), status, kun: kutayotgan(slug).includes(status) ? kunOldin(d.createdAt as string) : 0, guv: !!d.certNo }
  switch (slug) {
    case 'appeals':
      return { ...base, title: String(d.name), sub: oneLine(d.message), tag: APPEAL_TYPE[String(d.type)] }
    case 'memberships':
      return { ...base, title: String(d.name), sub: oneLine(d.place) }
    case 'officers':
      return { ...base, title: String(d.name), sub: oneLine([d.unit, d.place].filter(Boolean).join(', ')), tag: { t: lavozim(d.post).t, tone: d.post === 'yetakchi' ? 'yellow' : 'brown' }, yetakchi: d.post === 'yetakchi', korik: d.leaderReview === 'ha' ? 'ha' : d.leaderReview === 'yoq' ? 'yoq' : status === 'yangi' && YETAKCHI_KORADI.includes(d.post as Lavozim) ? 'kim' : undefined }
    case 'level-requests':
      return { ...base, title: String(d.name), sub: oneLine(d.place), tag: { t: darajaNomi(d.level), tone: 'brown' } }
    case 'achievements':
      return { ...base, title: String(d.name), sub: oneLine(d.title), tag: { t: yutuqTuriNomi(d.kind), tone: 'brown' } }
    case 'volunteers':
      return { ...base, title: String(d.name), sub: oneLine(d.dirs) }
    default:
      return { ...base, title: `“${oneLine(d.text, 80)}”`, sub: safePath(String(d.page ?? '')) }
  }
}

const yetakchiJavobi = (o: Pick<Officer, 'leaderReview' | 'leaderReviewAt' | 'leaderNote'>) =>
  `${o.leaderReview === 'ha' ? 'Tasdiqladi' : 'Rad etdi'}${o.leaderReviewAt ? `, ${sanaVaqt(o.leaderReviewAt)}` : ''}${o.leaderReview === 'yoq' && o.leaderNote ? `. Sababi: ${o.leaderNote}` : ''}`

/** Koordinator arizasida OTT yetakchisining javobi bo‘yicha saralash; “kim” — OTTda guvohnomali yetakchi yo‘q */
const KORIK: Record<string, Where> = {
  ha: { leaderReview: { equals: 'ha' } },
  yoq: { leaderReview: { equals: 'yoq' } },
  kim: { and: [{ leaderReview: { exists: false } }, { status: { equals: 'yangi' } }, { post: { in: [...YETAKCHI_KORADI] } }] },
}

/** Yetakchi va koordinatorlar arizasi: faoliyat turi bo‘yicha saralash; “koordinator” — yetakchidan boshqa hammasi */
const faoliyatSharti = (v?: string): Where | null => (v === 'koordinator' ? { post: { not_equals: 'yetakchi' } } : isLavozim(v) ? { post: { equals: v } } : null)

/** Röyxat: holat (“kut” — qaror kutayotganlar), qidiruv, tartib, sahifalaş; har bir holat böyiça son */
export async function listInbox(kind: InboxKind, p: { holat?: string; q?: string; sahifa?: string; jins?: string; band?: string; faoliyat?: string; tartib?: string; korik?: string }) {
  const payload = await getPayloadClient()
  const and: Where[] = []
  const q = qidiruvMatni(p.q ?? '')
  // bot odamga aytgan raqam: “5004” yoki “№ 5004”
  const raqam = Number(/^\s*[№#]?\s*(\d{1,9})\s*$/.exec(p.q ?? '')?.[1])
  if (q) and.push({ or: [...SEARCH[kind.slug].map((f) => ({ [f]: { like: q } })), ...(raqam ? [{ id: { equals: raqam } }] : [])] })
  if (kind.slug === 'volunteers' || kind.slug === 'memberships') {
    if (isJins(p.jins)) and.push({ gender: { equals: p.jins } })
    if (isBand(p.band)) and.push({ band: { equals: p.band } })
  }
  const qidiruv = [...and]
  const faoliyat = kind.slug === 'officers' ? faoliyatSharti(p.faoliyat) : null
  if (faoliyat) and.push(faoliyat)
  // faqat ro‘yxatni toraytiradi: varaqlar va javoblar soni o‘zgarmaydi
  const korik: Where[] = kind.slug === 'officers' && p.holat === 'kut' && p.korik && Object.hasOwn(KORIK, p.korik) ? [KORIK[p.korik]] : []
  const yetakchisiz = kind.slug === 'officers' && p.holat === 'yetakchisiz'
  const muddatli = (kind.slug === 'officers' || kind.slug === 'volunteers') && p.holat === 'muddat'
  const holat = yetakchisiz || muddatli || p.holat === 'kut' || kind.statuses.some((s) => s.v === p.holat) ? p.holat! : null
  const page = Math.max(1, Number.parseInt(p.sahifa ?? '1', 10) || 1)

  const holatSharti: Where[] = holat ? [yetakchisiz ? KORIK.kim : muddatli ? muddatSharti() : holat === 'kut' ? kutSharti(kind.slug) : { status: { equals: holat } }] : []
  // har bir faoliyat turidan shu holatda nechta borligi: tanlangan turdan qat’i nazar ko‘rinadi
  const turlar = kind.slug === 'officers' ? Promise.all(LAVOZIMLAR.map(async (l) => [l.v, (await payload.count({ collection: 'officers', where: { and: [...qidiruv, ...holatSharti, { post: { equals: l.v } }] }, overrideAccess: true })).totalDocs] as const)) : null
  const javoblar =
    kind.slug === 'officers' && holat === 'kut'
      ? Promise.all(Object.entries(KORIK).map(async ([k, w]) => [k, (await payload.count({ collection: 'officers', where: { and: [...and, ...holatSharti, w] }, overrideAccess: true })).totalDocs] as const))
      : null
  const kutmoqda = payload.count({ collection: kind.slug, where: { and: [...and, kutSharti(kind.slug)] }, overrideAccess: true })
  const [res, ...counts] = await Promise.all([
    payload.find({
      collection: kind.slug,
      where: { and: [...and, ...holatSharti, ...korik] },
      sort: p.tartib === 'eski' ? 'createdAt' : '-createdAt',
      page,
      limit: INBOX_PER_PAGE,
      depth: 0,
      overrideAccess: true,
    }),
    payload.count({ collection: kind.slug, where: { and }, overrideAccess: true }),
    ...kind.statuses.map((s) => payload.count({ collection: kind.slug, where: { and: [...and, { status: { equals: s.v } }] }, overrideAccess: true })),
  ])
  const kim = kind.slug === 'officers' ? (await payload.count({ collection: 'officers', where: { and: [...and, KORIK.kim] }, overrideAccess: true })).totalDocs : 0
  const muddat = kind.slug === 'officers' || kind.slug === 'volunteers' ? (await payload.count({ collection: kind.slug, where: { and: [...and, muddatSharti()] }, overrideAccess: true })).totalDocs : 0
  const son = Object.fromEntries(kind.statuses.map((s, i) => [s.v, counts[i + 1].totalDocs])) as Record<string, number>
  return {
    faoliyat: turlar ? (Object.fromEntries(await turlar) as Record<Lavozim, number>) : null,
    javoblar: javoblar ? (Object.fromEntries(await javoblar) as Record<'ha' | 'yoq' | 'kim', number>) : null,
    rows: res.docs.map((d) => toRow(kind.slug, d as unknown as Record<string, unknown>)),
    page: res.page ?? 1,
    totalPages: res.totalPages,
    totalDocs: res.totalDocs,
    holat: holat ?? 'all',
    counts: { ...son, yetakchisiz: kim, muddat, all: counts[0].totalDocs, kut: (await kutmoqda).totalDocs } as Record<string, number>,
  }
}

/** Guvohnoma berishdan oldin ariza ma’lumotini tuzatish. O‘qish joyi ro‘yxatda bo‘lmasa, o‘xshash nomlar taklif qilinadi */
async function arizaTahriri(m: Membership): Promise<TakrorArizasi['tahrir']> {
  if (m.certNo || m.checkReason === TUZATISH) return null
  const ottlar = await ottlarRoyxati()
  const hammasi = ottlar.flatMap((h) => h.ott)
  const joysiz = m.band === 'talaba' && !hammasi.includes(m.place)
  const xorijiy = /^\+(?!998)/.test(m.phone) || (typeof m.tgChat === 'object' && /^\+(?!998)/.test(m.tgChat?.phone ?? ''))
  return {
    asl: malumotOl(m),
    ottlar,
    joy: joysiz ? { takliflar: oxshashOttlar(m.place, hammasi), ogoh: xorijiy ? 'Telefon raqami xorijiy: arizachi haqiqatan chet elda o‘qiyotgan bo‘lishi mumkin. Avval o‘zidan so‘rang.' : '' } : null,
  }
}

async function takrorBloki(eski: Membership | null, m: Membership): Promise<TakrorArizasi> {
  const t = takrorTayyorla(eski, m)
  const tahrir = await arizaTahriri(m)
  return { ...t, tahrir, radSabablari: radSabablari(m.checkReason, { takror: !!eski, joyTogri: !!tahrir && !tahrir.joy }), ...(m.checkReason === ROYXATSIZ && tahrir && !tahrir.joy ? { sabab: JOYI_TOGRI } : {}) }
}

function takrorTayyorla(e: Membership | null, y: Membership): Omit<TakrorArizasi, 'tahrir' | 'radSabablari'> {
  const tg = (m: Membership | null) => (m?.tgChat && typeof m.tgChat === 'object' ? [telefonKorinish(m.tgChat.phone), m.tgChat.username ? `@${m.tgChat.username}` : m.tgChat.name].filter(Boolean).join(', ') : '')
  const surat = (m: Membership | null) => (m?.photo && typeof m.photo === 'object' ? (m.photo.url ?? null) : null)
  const q = (t: string, f: (m: Membership) => string | null | undefined) => ({ t, eski: (e && f(e)) || '', yangi: f(y) || '' })
  const amalda = !!e?.certNo && guvohnomaHolati(e, bugunSana()) === 'haqiqiy'
  return {
    sabab: `${y.checkReason ?? (!e ? 'Avvalgi a’zoning yozuvi o‘chirilgan. Arizani tekshirib, qaror qabul qiling.' : birOdam(e, y) ? 'Shu ism va tug‘ilgan sana bilan avval guvohnoma berilgan, lekin Telegram hisobi boshqa.' : 'Shu Telegram hisobi bilan boshqa ism yoki tug‘ilgan sanaga guvohnoma berilgan.')}${e && !amalda ? ' Avvalgi guvohnoma hozir amalda emas.' : ''}`,
    yolgiz: !e,
    tuzatish: y.checkReason === TUZATISH,
    raqam: e?.certNo ?? '',
    amalda,
    qatorlar: [q('Ism', (m) => m.name), q('Tug‘ilgan sana', (m) => nuqtali(m.birthDate)), q('Telefon', (m) => telefonKorinish(m.phone)), q('Pochta', (m) => m.email), q('O‘qish yoki ish joyi', (m) => m.place),
      // kamroq o‘zgaradigan maydonlar faqat farq qilganda chiqadi: tasdiqlanadigan hech bir o‘zgarish ko‘rinmay qolmaydi
      ...[q('Jinsi', (m) => jinsNomi(m.gender)), q('Fuqaroligi', (m) => FUQAROLIK.find((f) => f.v === m.citizenship)?.t), q('O‘qishi yoki ishi', (m) => bandNomi(m.band ?? '')), q('Hududi', (m) => m.region)].filter((x) => e && x.eski !== x.yangi), { t: 'Telegram', eski: tg(e), yangi: tg(y) }],
    suratEski: surat(e),
    suratYangi: surat(y.checkReason === TUZATISH ? e : y),
  }
}

/** Bitta xabar — körsatiş uçun tayyor maydonlar bilan */
export async function getInboxItem(kind: InboxKind, id: number, isAdmin: boolean): Promise<InboxItem | null> {
  const payload = await getPayloadClient()
  let d: Record<string, unknown>
  try {
    d = (await payload.findByID({ collection: kind.slug, id, depth: 1, overrideAccess: true })) as unknown as Record<string, unknown>
  } catch {
    return null
  }
  const base = { id, slug: kind.slug, created: sanaVaqt(d.createdAt as string), status: String(d.status ?? 'yangi'), tarix: await tarix(kind.slug, id) }
  const contact = (x: { phone?: string | null; email?: string | null }): Field[] => [
    ...(x.phone ? [{ t: 'Telefon', v: telefonKorinish(x.phone), href: tel(x.phone), copy: true }] : []),
    ...(x.email ? [{ t: 'Elektron pochta', v: x.email, href: `mailto:${x.email}`, copy: true }] : []),
  ]

  const tgMaydon = (c: number | TgChat | null | undefined, tel1?: string | null): Field[] =>
    c && typeof c === 'object'
      ? [
          { t: 'Telegram raqami', v: c.phone ? `${telefonKorinish(c.phone)}${tel1 && tel1 !== c.phone ? ' (shakldagidan farq qiladi)' : ''}` : 'Tasdiqlanmagan', ...(c.phone ? { href: tel(c.phone), copy: true } : {}) },
          { t: 'Telegram username', v: c.username ? `@${c.username}` : 'Qo‘yilmagan', ...(c.username ? { href: `https://t.me/${c.username}`, copy: true } : {}) },
        ]
      : []
  const tgSuhbat = (c: number | TgChat | null | undefined) => (c && typeof c === 'object' ? { id: c.id, kim: c.username ? `@${c.username}` : (c.name ?? 'Telegram') } : undefined)

  if (kind.slug === 'appeals') {
    const a = d as unknown as Appeal
    const f = a.file && typeof a.file === 'object' ? (a.file as AppealFile) : null
    return {
      ...base,
      title: a.name,
      note: a.note ?? '',
      tag: APPEAL_TYPE[a.type],
      fields: [...contact(a), ...tgMaydon(a.tgChat, a.phone)],
      body: { t: 'Murojaat matni', v: a.message },
      ijro: await ijroMalumoti(a),
      suhbat: tgSuhbat(a.tgChat),
      file: f?.url ? { name: f.filename ?? 'fayl', url: f.url, size: kb(f.filesize), mime: f.mimeType ?? '' } : undefined,
    }
  }
  if (kind.slug === 'memberships') {
    const m = d as unknown as Membership
    const eski = m.status === 'tekshir' && m.dupOf && typeof m.dupOf === 'object' ? await payload.findByID({ collection: 'memberships', id: m.dupOf.id, depth: 1, overrideAccess: true, disableErrors: true }) : null
    return {
      ...base,
      title: m.name,
      note: m.note ?? '',
      tag: m.certNo ? { t: darajaNomi(m.level), tone: 'brown' } : undefined,
      fields: [
        ...contact(m),
        ...tgMaydon(m.tgChat, m.phone),
        m.birthDate ? { t: 'Tug‘ilgan sanasi', v: nuqtali(m.birthDate) } : { t: 'Tug‘ilgan yili', v: String(m.birthYear) },
        ...(m.birthRegion ? [{ t: 'Tug‘ilgan joyi', v: tugJoyMatni(m) }] : []),
        ...(m.citizenship ? [{ t: 'Fuqaroligi', v: FUQAROLIK.find((f) => f.v === m.citizenship)?.t ?? '' }] : []),
        { t: m.band === 'ishlaydi' ? 'Ish joyi' : 'O‘qish yoki ish joyi', v: m.place },
        ...(m.region ? [{ t: 'Hudud', v: m.region }] : []),
      ],
      shaxs: { jins: m.gender ?? '', band: m.band ?? '' },
      suhbat: tgSuhbat(m.tgChat),
      takror: m.status === 'tekshir' ? await takrorBloki(eski, m) : undefined,
      guvohnoma: m.certNo
        ? {
            malumot: malumotOl(m),
            ottlar: await ottlarRoyxati(),
            raqam: m.certNo,
            daraja: isDaraja(m.level) ? m.level : 'azo',
            holat: guvohnomaHolati(m, bugunSana()),
            bekor: !!m.certRevokedAt,
            sahifa: isAdmin ? `/uz/guvohnoma/${m.certToken}` : null,
            tekshiruv: `/uz/tekshiruv/${m.certCode}`,
            surat: m.photo && typeof m.photo === 'object' ? ((m.photo as MembershipPhoto).url ?? null) : null,
            suratId: m.photo && typeof m.photo === 'object' ? m.photo.id : null,
            suratYopiq: await yopiqmi(m.tgChat),
          }
        : undefined,
    }
  }
  if (kind.slug === 'officers') {
    const o = d as unknown as Officer
    const L = lavozim(o.post)
    const ochiq = o.status === 'yangi' || o.status === 'tavsiya'
    const yetakchi = ochiq && o.post !== 'hududiy' ? await amaldagiYetakchi(o.place) : null
    const ozi = (y: Officer) => !!o.tgChat && y.tgChat === (typeof o.tgChat === 'object' ? o.tgChat.id : o.tgChat) && (y.certValidUntil ?? '9') <= uzaytirishKuni()
    const saytda = ochiq && o.post === 'yetakchi' ? (await getOtts()).find((x) => x.otm === o.place)?.leader?.name : null
    const ogoh = [
      ...(o.post === 'yetakchi' && yetakchi ? [ozi(yetakchi) ? `Arizachi amaldagi yetakchi, guvohnomasi ${nuqtali(yetakchi.certValidUntil)} sanasigacha: ${yetakchi.certNo}. Yangi saylov sanasini tekshiring. Tasdiqlansa, avvalgisi o‘zi almashtiriladi.` : `Bu OTTda amaldagi guvohnoma bor: ${yetakchi.name}, ${yetakchi.certNo}. Yetakchi almashgan bo‘lsa, avvalgi guvohnomani bekor qiling.`] : []),
      ...(o.post === 'yetakchi' && ochiq && o.note?.includes(DAVO) ? [DAVO] : []),
      ...(o.post === 'yetakchi' && ochiq ? [saytda ? `Saytda ko‘rsatilgan yetakchi: ${saytda}.` : 'Saytda bu OTT uchun yetakchi ko‘rsatilmagan.'] : []),
    ]
    return {
      ...base,
      title: o.name,
      note: o.note ?? '',
      tag: { t: L.t, tone: 'brown' },
      fields: [
        ...contact(o),
        ...tgMaydon(o.tgChat, o.phone),
        ...(o.gender ? [{ t: 'Jinsi', v: jinsNomi(o.gender) }] : []),
        ...(o.citizenship ? [{ t: 'Fuqaroligi', v: FUQAROLIK.find((f) => f.v === o.citizenship)?.t ?? '' }] : []),
        { t: 'Tug‘ilgan sanasi', v: nuqtali(o.birthDate) || 'Kiritilmagan' },
        { t: 'Tug‘ilgan joyi', v: tugJoyMatni(o) || 'Kiritilmagan' },
        { t: 'Oliy ta’lim tashkiloti', v: o.place },
        { t: 'Faoliyat turi', v: toliqNom(o) },
        ...(o.course ? [{ t: 'Kursi', v: o.course }] : []),
        ...(o.major ? [{ t: 'Ta’lim yo‘nalishi', v: o.major }] : []),
        { t: L.sana, v: nuqtali(o.appointedAt) },
        ...(o.leaderReview ? [{ t: 'OTT yetakchisining javobi', v: yetakchiJavobi(o) }] : []),
        ...(o.certNo ? [{ t: 'Amal qilish muddati', v: nuqtali(o.certValidUntil) }] : []),
      ],
      suhbat: tgSuhbat(o.tgChat),
      rahbar: {
        raqam: o.certNo ?? null,
        holat: o.certNo ? guvohnomaHolati(o, bugunSana()) : null,
        bekor: !!o.certRevokedAt,
        sahifa: isAdmin ? `/uz/guvohnoma/${o.certToken}` : null,
        tekshiruv: `/uz/tekshiruv/${o.certCode}`,
        surat: o.photo && typeof o.photo === 'object' ? ((o.photo as MembershipPhoto).url ?? null) : null,
        suratId: o.photo && typeof o.photo === 'object' ? o.photo.id : null,
        suratYopiq: await yopiqmi(o.tgChat),
        sahifaSurati: o.pagePhoto && typeof o.pagePhoto === 'object' ? (o.pagePhoto.url ?? null) : null,
        tosiq: o.certNo ? null : tasdiqTosigi(o),
        yetakchi: o.post === 'yetakchi',
        qisqa: [
          { t: 'Oliy ta’lim tashkiloti', v: o.place },
          ...(o.post === 'yetakchi' ? [] : [{ t: 'Yo‘nalishi yoki fakulteti', v: o.unit || 'Ko‘rsatilmagan' }]),
          ...(o.leaderReview ? [{ t: 'OTT yetakchisining javobi', v: yetakchiJavobi(o) }] : []),
        ],
        sana: o.appointedAt,
        sanaNomi: L.sana,
        birlik: o.unit ?? '',
        post: o.post as string,
        muddat: rahbarMuddati(o.post, o.appointedAt),
        kabinet: isAdmin && amaldagi(o) ? { berilgan: o.kabinetAt ? nuqtali(bugunSana(new Date(o.kabinetAt))) : null, ozi: !!o.kabinetOzi } : null,
        ogoh,
        tahrir:
          isAdmin && (o.certNo ? o.status === 'qabul' && guvohnomaHolati(o, bugunSana()) === 'haqiqiy' : ochiq)
            ? { korilgan: o.updatedAt, asl: rahbarMalumoti(o), ottlar: await kengashOttlari(), fakultetlar: await ottFakultetlari(o.place) }
            : null,
      },
    }
  }
  if (kind.slug === 'level-requests') {
    const q = d as unknown as LevelRequest
    const azoId = q.member && typeof q.member === 'object' ? q.member.id : q.member
    const m = azoId ? await payload.findByID({ collection: 'memberships', id: azoId, depth: 1, overrideAccess: true, disableErrors: true }) : null
    return {
      ...base,
      title: q.name,
      note: q.note ?? '',
      tag: { t: `${darajaNomi(q.from)} → ${darajaNomi(q.level)}`, tone: 'brown' },
      fields: [
        ...(m ? [...contact(m), ...tgMaydon(m.tgChat, m.phone)] : []),
        { t: 'O‘qish yoki ish joyi', v: q.place },
        ...(m ? [{ t: 'Hozirgi bosqichi', v: darajaNomi(m.level) }, { t: 'Guvohnoma raqami', v: m.certNo ?? '' }, { t: 'A’zo bo‘lgan sanasi', v: nuqtali(m.certIssuedAt) }] : []),
        ...(q.leaderReview ? [{ t: 'OTT yetakchisining javobi', v: `${q.leaderReview === 'ha' ? 'Tavsiya berdi' : 'Tavsiya bermadi'}${q.leaderNote ? `. ${q.leaderNote}` : ''}` }] : []),
      ],
      body: { t: 'Qilgan ishlari', v: q.text },
      suhbat: tgSuhbat(m?.tgChat),
      bosqich: { yetakchiIzohi: q.leaderReview === 'yoq' ? (q.leaderNote ?? '') : '', azo: m?.certNo ? m.id : null, bosqich: q.level, fayllar: (q.files ?? []).flatMap((f) => (typeof f === 'object' && f.url ? [{ name: f.filename ?? 'fayl', url: f.url }] : [])), sabab: q.reason ?? '' },
    }
  }
  if (kind.slug === 'achievements') {
    const y = d as unknown as Achievement
    const f = y.file && typeof y.file === 'object' ? (y.file as AppealFile) : null
    const egasi = typeof y.chat === 'object' ? y.chat.id : y.chat
    const bir: Where[] = [...(y.fileHash ? [{ fileHash: { equals: y.fileHash } }] : []), ...(y.link ? [{ link: { equals: y.link } }] : [])]
    const takror = bir.length ? (await payload.find({ collection: 'achievements', where: { and: [{ chat: { not_equals: egasi } }, { or: bir }] }, limit: 10, depth: 0, overrideAccess: true })).docs : []
    return {
      ...base,
      title: y.title,
      note: y.note ?? '',
      tag: { t: yutuqTuriNomi(y.kind), tone: 'brown' },
      fields: [{ t: 'Egasi', v: y.name }, { t: y.kind === 'tajriba' ? 'Muddati' : 'Yili', v: y.kind === 'tajriba' ? yutuqIzohi(y) : String(y.year) }, ...(y.link ? [{ t: 'Dalil havolasi', v: y.link, href: y.link }] : []), ...tgMaydon(y.chat)],
      suhbat: tgSuhbat(y.chat),
      yutuq: { sabab: y.status === 'rad' ? (y.reason ?? '') : '', qaror: y.decidedAt ? sanaVaqt(y.decidedAt) : '', takror: takror.map((x) => ({ id: x.id, ism: x.name, nima: y.fileHash && x.fileHash === y.fileHash ? 'aynan shu fayl' : 'shu havola', ozgarish: x.title })) },
      body: y.text ? { t: 'Izoh', v: y.text } : undefined,
      file: f?.url ? { name: f.filename ?? 'fayl', url: f.url, size: kb(f.filesize), mime: f.mimeType ?? '' } : undefined,
    }
  }
  if (kind.slug === 'volunteers') {
    const v = d as unknown as Volunteer
    return {
      ...base,
      title: v.name,
      note: v.note ?? '',
      fields: [
        ...contact(v),
        ...tgMaydon(v.tgChat, v.phone),
        v.birthDate ? { t: 'Tug‘ilgan sanasi', v: nuqtali(v.birthDate) } : { t: 'Tug‘ilgan yili', v: String(v.birthYear) },
        ...(v.birthRegion ? [{ t: 'Tug‘ilgan joyi', v: tugJoyMatni(v) }] : []),
        { t: v.band === 'ishlaydi' ? 'Ish joyi' : 'O‘qish yoki ish joyi', v: v.place },
        ...(v.region ? [{ t: 'Hudud', v: v.region }] : []),
        { t: 'Yo‘nalishlar', v: v.dirs },
        ...(v.time ? [{ t: 'Bandlik vaqti', v: v.time }] : []),
      ],
      shaxs: { jins: v.gender ?? '', band: v.band ?? '' },
      suhbat: tgSuhbat(v.tgChat),
      radSabablari: volRadSabablari(v.region),
      volontyor: v.tgChat ? { yuborilgan: v.invitedAt ? sanaVaqt(v.invitedAt) : null } : undefined,
      volGuvohnoma:
        v.status === 'qabul' || v.certNo
          ? {
              tahrir: v.certNo && v.status === 'qabul' && guvohnomaHolati(v, bugunSana()) !== 'bekor' ? { asl: volMalumoti(v), ottlar: await ottlarRoyxati() } : null,
              kam: v.certNo ? [] : yetishmaydi(v),
              raqam: v.certNo ?? '',
              surat: v.photo && typeof v.photo === 'object' ? ((v.photo as MembershipPhoto).url ?? null) : null,
              suratId: v.photo && typeof v.photo === 'object' ? v.photo.id : null,
              suratYopiq: await yopiqmi(v.tgChat),
              holat: v.certNo ? guvohnomaHolati(v, bugunSana()) : null,
              level: isVolDaraja(v.level) ? v.level : 'volontyor',
              direction: v.direction || v.dirs.split('; ')[0],
              team: v.team ?? '',
              yonalishlar: (await getVolDirs()).map((d) => d.t),
              soatlar: [...(v.hours ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
              berilgan: v.certIssuedAt ?? '',
              muddat: v.certValidUntil ?? '',
              sahifa: isAdmin ? `/uz/guvohnoma/${v.certToken}` : null,
              tekshiruv: `/uz/tekshiruv/${v.certCode}`,
              bugun: bugunSana(),
            }
          : undefined,
      body: v.about ? { t: 'Tajriba va qiziqishlar', v: v.about } : undefined,
    }
  }
  const t = d as unknown as TextError
  return {
    ...base,
    title: `“${oneLine(t.text, 80)}”`,
    note: null,
    fields: [],
    textError: { text: t.text, context: t.context ?? '', comment: t.comment ?? '', page: safePath(t.page) },
  }
}

/** Yetakchi tavsiya bermay, sababini yozgan va Kengash qarorini kutayotgan bosqich arizalari: birdan rad etish uchun, eng eskisi birinchi */
export async function tavsiyasizlar() {
  const r = await (await getPayloadClient()).find({ collection: 'level-requests', where: { and: [{ status: { equals: 'yangi' } }, { leaderReview: { equals: 'yoq' } }] }, sort: 'createdAt', limit: 200, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.filter((d) => (d.leaderNote ?? '').trim().length >= 5).map((d) => ({ id: d.id, ism: d.name, joy: d.place, bosqich: darajaNomi(d.level), sabab: d.leaderNote!.trim() }))
}
