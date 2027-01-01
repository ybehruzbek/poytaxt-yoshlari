import 'server-only'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { telefonKorinish, telefonNorm } from '@/lib/telefon'
import { db } from '@/lib/tgchat/yozish'
import type { Media, Officer, Ott } from '@/payload-types'

/** Yetakchining saytdagi sahifasi (OTT yozuvi ichida). Kabinetdan o‘zgartiriladigan maydonlar */
export type SaytMalumot = { role: string; spec: string; phone: string; email: string; telegram: string; instagram: string; facebook: string; about: string; reception: string; achievements: string[] }
export const MAYDON: Record<keyof SaytMalumot, string> = { role: 'Kursi yoki ish joyi', spec: 'Mutaxassisligi', phone: 'Telefon', email: 'Elektron pochta', telegram: 'Telegram', instagram: 'Instagram', facebook: 'Facebook', about: 'Faoliyati haqida', reception: 'Qabul kunlari', achievements: 'Yutuqlari' }

const kalit = (s: string) => s.toLocaleLowerCase('uz').split(/\s+/).slice(0, 2).map((w) => w.replace(/[^a-z]/g, '')).join(' ')
/** Bir odammi: familiya va ismi bir xil (apostrof va otasining ismidagi farq hisobga olinmaydi) */
export const birIsm = (a: string, b: string) => !!kalit(a).trim() && kalit(a) === kalit(b)

/** Ikki so‘z orasidagi farq: nechta harf qo‘shilgan, tushgan yoki almashgan */
function masofa(a: string, b: string): number {
  let q = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const n = [i]
    for (let j = 1; j <= b.length; j++) n[j] = Math.min(q[j] + 1, n[j - 1] + 1, q[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    q = n
  }
  return q[b.length]
}
type Odam = { lastName?: string | null; firstName?: string | null; birthDate?: string | null }
/**
 * Tuzatishdan keyin ham o‘sha odammi: ismi yaqin yozilgan yoki tug‘ilgan sanasi o‘zgarmay, familiyasi yoki ismidan bittasi
 * almashgan (masalan, nikohdan keyingi familiya). Qolgani tuzatish emas, guvohnomani boshqa odam nomiga yozish.
 */
export function oshaOdam(a: Odam, b: Odam): boolean {
  if (yaqinOdam(a, b)) return true
  const [x, y] = [sof(a), sof(b)]
  return !!a.birthDate && a.birthDate === b.birthDate && x.some((s, i) => !!s && masofa(s, y[i]) <= 1)
}
// maydonlar alohida va to‘liq solishtiriladi: familiyaga ism ham qo‘shib yozilsa, farq ko‘rinadi
const sof = (o: Odam) => [o.lastName, o.firstName].map((s) => (s ?? '').toLocaleLowerCase('uz').normalize('NFD').replace(/[^a-z]/g, ''))
/** Familiya va ismda jami ikki harfgacha farq; ularning o‘rni almashgan bo‘lishi ham mumkin */
export function yaqinOdam(a: Odam, b: Odam): boolean {
  const [x, y] = [sof(a), sof(b)]
  if (![...x, ...y].every(Boolean)) return false
  const mos = (y: string[]) => x.every((s, i) => masofa(s, y[i]) <= (Math.min(s.length, y[i].length) < 5 ? 1 : 2)) && masofa(x[0], y[0]) + masofa(x[1], y[1]) <= 2
  return mos(y) || mos([y[1], y[0]])
}
/**
 * Yozilishi yaqin ismlar: “Abdullo” va “Abdulloh”, “Muxammad” va “Muhammad”; familiya va ism o‘rni almashgan bo‘lishi ham mumkin.
 * Bunday arizani bot o‘zi rad etmaydi, bir odam ekanini xodim hal qiladi.
 */
export function yaqinIsm(a: string, b: string): boolean {
  const [x, y] = [kalit(a).split(' '), kalit(b).split(' ')]
  if (x.length < 2 || y.length < 2) return birIsm(a, b)
  if (![...x, ...y].every(Boolean)) return false
  // familiya va ismda jami ikki harfgacha, qisqa so‘zda bitta harf
  const mos = (l: [string, string][]) => l.every(([s, t]) => masofa(s, t) <= (Math.min(s.length, t.length) < 5 ? 1 : 2)) && l.reduce((n, [s, t]) => n + masofa(s, t), 0) <= 2
  return mos([[x[0], y[0]], [x[1], y[1]]]) || mos([[x[0], y[1]], [x[1], y[0]]])
}

const sozlar = (s: string) => s.toLocaleLowerCase('uz').split(/\s+/).map((w) => w.replace(/[^a-z]/g, '').replace(/(?<=[a-z]{3})(jon|xon|bek)$/, ''))
/**
 * Saytdagi yozuv shu yetakchiniki, faqat ismi boshqacha yozilganmi: “Nurixon” va “Nurxon”, “Shaxzodjon” va “Shaxzod”.
 * Bunda sahifadagi surat va ma’lumot saqlanadi, faqat ism guvohnomadagidek to‘g‘rilanadi. Otasining ismi ikkalasida
 * ham yozilgan va yaqin bo‘lishi shart: familiyasi o‘xshash boshqa odamga avvalgi yetakchining ma’lumoti o‘tmaydi.
 */
export function saytdaOzi(saytda: string, ism: string): boolean {
  if (birIsm(saytda, ism)) return true
  const [x, y] = [sozlar(saytda), sozlar(ism)]
  return !!x[2] && !!y[2] && masofa(x[2], y[2]) <= (Math.min(x[2].length, y[2].length) < 5 ? 1 : 2) && (yaqinIsm(saytda, ism) || yaqinIsm(x.join(' '), y.join(' ')))
}

export async function ottYozuvi(place: string): Promise<Ott | null> {
  return (await (await db()).find({ collection: 'otts', locale: 'uz', where: { otm: { equals: place } }, limit: 1, depth: 1, pagination: false, overrideAccess: true })).docs[0] ?? null
}

/** Saytda shu odam yetakchi bo‘lib turgan bo‘lsa, ismi u yerda ham to‘g‘rilanadi. Surati va boshqa ma’lumoti o‘zgarmaydi */
export async function saytdaIsm(o: Officer, ism: string): Promise<void> {
  const ott = await ottYozuvi(o.place)
  if (!ott || !birIsm(ott.leader?.name ?? '', o.name)) return
  const img = ott.leader?.img
  await (await db()).update({ collection: 'otts', id: ott.id, locale: 'uz', data: { leader: { ...ott.leader, img: img && typeof img === 'object' ? img.id : img, name: ism } }, overrideAccess: true })
}

export type Sahifa = { ottId: number; ozimniki: boolean; ism: string; slug: string; surat: string; m: SaytMalumot } | null
/** Saytdagi sahifa boshqa shaxs nomida bo‘lsa (avvalgi yetakchi), uni o‘zgartirib bo‘lmaydi: avval Kengash biriktiradi */
export async function sahifam(y: Officer): Promise<Sahifa> {
  const o = await ottYozuvi(y.place)
  if (!o) return null
  const l = o.leader ?? {}
  const img = l.img && typeof l.img === 'object' ? (l.img as Media) : null
  return {
    ottId: o.id,
    ozimniki: birIsm(l.name ?? '', y.name),
    ism: l.name ?? '',
    slug: l.slug ?? '',
    surat: img?.url ?? '',
    m: { role: l.role ?? '', spec: l.spec ?? '', phone: l.phone ?? '', email: l.email ?? '', telegram: l.telegram ?? '', instagram: l.instagram ?? '', facebook: l.facebook ?? '', about: l.about ?? '', reception: l.reception ?? '', achievements: (l.achievements ?? []).map((x) => x.t ?? '').filter(Boolean) },
  }
}

const HAVOLA = { telegram: ['t.me', /^[A-Za-z]\w{3,31}$/], instagram: ['instagram.com', /^[\w.]{1,30}$/], facebook: ['facebook.com', /^[\w.]{3,60}$/] } as const
/** “@nom”, “t.me/nom” yoki to‘liq havola → bitta shakl. Boshqa saytga havola qabul qilinmaydi */
export function tarmoqHavolasi(k: keyof typeof HAVOLA, xom: string): string | null {
  const s = xom.trim()
  if (!s) return ''
  const [sayt, qoida] = HAVOLA[k]
  const nom = s.replace(/^https?:\/\//i, '').replace(/^(www|m)\./i, '').replace(new RegExp(`^(${sayt.replace('.', '\\.')}|telegram\\.me)/`, 'i'), '').replace(/^@/, '').split(/[/?#]/)[0]
  return qoida.test(nom) ? `https://${sayt}/${nom}` : null
}

const HAVOLALI = /(https?:|www\.|\b[a-z0-9-]+\.(uz|com|ru|net|org|me|io|info)\b|@\w)/i
/** Tekshirish va bitta shaklga keltirish; xato bo‘lsa — qaysi maydonda */
export function saytTekshir(x: Record<string, unknown>): { m: SaytMalumot } | { xato: string; k: keyof SaytMalumot } {
  const s = (k: keyof SaytMalumot, max: number) => toJoriyAlifbo((typeof x[k] === 'string' ? (x[k] as string) : '').slice(0, max + 1).trim())
  const m: SaytMalumot = { role: s('role', 160), spec: s('spec', 160), phone: '', email: (typeof x.email === 'string' ? x.email : '').trim().toLowerCase().slice(0, 161), telegram: '', instagram: '', facebook: '', about: s('about', 1500), reception: s('reception', 120), achievements: [] }
  for (const [k, max] of [['role', 160], ['spec', 160], ['about', 1500], ['reception', 120]] as const) {
    if (m[k].length > max) return { k, xato: `“${MAYDON[k]}” ${max} belgidan oshmasin.` }
    if (HAVOLALI.test(m[k])) return { k, xato: `“${MAYDON[k]}”da havola va manzil yozilmaydi.` }
  }
  if (m.role.length < 3) return { k: 'role', xato: 'O‘qish yoki ish joyingizni yozing.' }
  if (m.email && (!/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[a-z]{2,}$/.test(m.email) || m.email.length > 160)) return { k: 'email', xato: 'Elektron pochta manzilini to‘g‘ri yozing.' }
  const tel = typeof x.phone === 'string' ? x.phone.trim() : ''
  if (tel) {
    const n = telefonNorm(tel)
    if (!n) return { k: 'phone', xato: 'Telefon raqamini to‘g‘ri yozing: +998 90 123 45 67.' }
    m.phone = telefonKorinish(n).replace(/\u00a0/g, ' ')
  }
  for (const k of ['telegram', 'instagram', 'facebook'] as const) {
    const h = tarmoqHavolasi(k, typeof x[k] === 'string' ? (x[k] as string).slice(0, 200) : '')
    if (h === null) return { k, xato: `${MAYDON[k]} manzilini to‘g‘ri yozing, masalan @nomingiz.` }
    m[k] = h
  }
  const y = Array.isArray(x.achievements) ? x.achievements : []
  m.achievements = y.filter((v): v is string => typeof v === 'string').map((v) => toJoriyAlifbo(v.trim().replace(/\s+/g, ' ').slice(0, 201))).filter(Boolean)
  if (m.achievements.length > 12) return { k: 'achievements', xato: 'Yutuqlar 12 tadan oshmasin.' }
  if (m.achievements.some((v) => v.length > 200 || HAVOLALI.test(v))) return { k: 'achievements', xato: 'Har bir yutuq 200 belgidan oshmasin, havola yozilmasin.' }
  return { m }
}

export type Farq = { k: string; t: string; eski: string; yangi: string }
const matn = (v: string | string[]) => (Array.isArray(v) ? v.join('; ') : v)
export const farqlar = (eski: SaytMalumot, yangi: SaytMalumot): Farq[] =>
  (Object.keys(MAYDON) as (keyof SaytMalumot)[]).filter((k) => matn(eski[k]) !== matn(yangi[k])).map((k) => ({ k, t: MAYDON[k], eski: matn(eski[k]), yangi: matn(yangi[k]) }))

/** Saytdagi sahifani yangilaydi. Ism, OTT, saylangan sana va sahifa manzili o‘zgarmaydi */
export async function saytSaqla(ottId: number, m: Partial<SaytMalumot>, img?: number): Promise<void> {
  const payload = await db()
  const { leader } = await payload.findByID({ collection: 'otts', id: ottId, locale: 'uz', depth: 0, overrideAccess: true })
  const { achievements, ...qolgan } = m
  const eski = leader?.achievements ?? []
  // qatorlar raqami saqlanadi: rus va ingliz tilidagi tarjimasi yo‘qolmaydi
  const yutuq = achievements?.map((t, i) => ({ ...(eski.find((e) => e.t === t) ?? (eski.length === achievements.length ? eski[i] : undefined) ?? {}), t }))
  await payload.update({ collection: 'otts', id: ottId, locale: 'uz', data: { leader: { ...leader, ...qolgan, ...(yutuq ? { achievements: yutuq } : {}), ...(img ? { img } : {}) } }, overrideAccess: true })
}
