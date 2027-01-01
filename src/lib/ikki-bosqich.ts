/**
 * Ikki bosqichli kirish: to‘g‘ri paroldan keyin xodimning bog‘langan Telegramiga bir martalik kod boradi. Xodim uni “Hisobim”
 * bo‘limida o‘zi yoqadi (`users.tg_ikki`). Telegram ishlamasa, yoqilganda berilgan zaxira kodlardan biri yoziladi.
 *
 * To‘siq to‘plamning `beforeLogin` ilgagida turadi: so‘rov qaysi yo‘l bilan kelmasin, kodsiz sessiya ochilmaydi (Payload
 * tranzaksiyani bekor qiladi). Kutilayotgan kodlar xotirada: server qayta ishga tushsa, xodim kirishni boshidan boshlaydi.
 */
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { APIError, type CollectionBeforeLoginHook } from 'payload'

export const QURILMA = 'yk_qurilma'
const ESLAB = 30 * 24 * 3600
const MUDDAT = 5 * 60_000
const URINISH = 5
const ZAXIRA_SONI = 8

export type Ikki = { at: string; zaxira: string[] }
export type IkkiXodim = { id: number; email: string; salt?: string | null; tgId?: string | null; tgIkki?: Ikki | null }
type Baza = { execute: (q: ReturnType<typeof sql>) => Promise<{ rows: Record<string, unknown>[] }> }

export const yoqilgan = (x: Pick<IkkiXodim, 'tgId' | 'tgIkki'> | null | undefined): boolean => !!x?.tgId && !!x.tgIkki?.at

const teng = (a: string, b: string) => {
  const [x, y] = [Buffer.from(a), Buffer.from(b)]
  return x.length === y.length && timingSafeEqual(x, y)
}

/* ---------- Eslab qolingan qurilma ---------- */

/** Imzoga parol tuzi, Telegram va yoqilgan vaqt kiradi: ulardan biri almashsa, eslab qolingan hamma qurilma unutiladi */
const imzo = (sir: string, x: IkkiXodim, tugash: number) => createHmac('sha256', sir).update(JSON.stringify(['qurilma', x.id, tugash, x.salt, x.tgId, x.tgIkki?.at])).digest('base64url')

export function qurilmaCookie(sir: string, x: IkkiXodim): string {
  const tugash = Math.floor(Date.now() / 1000) + ESLAB
  return `${QURILMA}=${x.id}.${tugash}.${imzo(sir, x, tugash)}; Path=/api/users; Max-Age=${ESLAB}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`
}

export function qurilmaTanish(sir: string, x: IkkiXodim, cookie: string | null): boolean {
  const m = new RegExp(`(?:^|;\\s*)${QURILMA}=(\\d+)\\.(\\d+)\\.([\\w-]+)`).exec(cookie ?? '')
  return !!m && Number(m[1]) === x.id && Number(m[2]) * 1000 > Date.now() && teng(m[3], imzo(sir, x, Number(m[2])))
}

/** Panel ichida joriy parolni so‘rash (local API) sessiya bermaydi, unga kod kerak emas */
export const ikkiTosiq: CollectionBeforeLoginHook = async ({ req, user }) => {
  if (req.payloadAPI === 'local') return
  const x = (await req.payload.db.findOne({ collection: 'users', where: { id: { equals: user.id } }, req })) as unknown as IkkiXodim | null
  if (!yoqilgan(x) || qurilmaTanish(req.payload.secret, x!, req.headers.get('cookie'))) return
  throw new APIError('Bu hisobda ikki bosqichli kirish yoqilgan. Panelga /boshqaruv manzili orqali kiring.', 403, { ikki: true }, true)
}

/* ---------- Kutilayotgan kodlar ---------- */

type Kutilgan = { xodim: number; kod: string; tugash: number; urinish: number }
const kutilgan = new Map<string, Kutilgan>()

export function kodOch(xodim: number): { id: string; kod: string } {
  for (const [k, v] of kutilgan) if (v.tugash < Date.now()) kutilgan.delete(k)
  const id = randomBytes(24).toString('base64url')
  const kod = String(randomInt(0, 1_000_000)).padStart(6, '0')
  kutilgan.set(id, { xodim, kod, tugash: Date.now() + MUDDAT, urinish: 0 })
  return { id, kod }
}

/**
 * Kod tekshiriladi. Urinish tekshiruvdan OLDIN sanaladi, to‘g‘ri kod bir marta ishlaydi. `tugadi` — bu so‘rov bilan boshqa
 * urinib bo‘lmaydi, parol qaytadan yoziladi.
 */
export async function kodTekshir(baza: Baza, id: string, kodIn: string): Promise<{ xodim: number; zaxira: boolean } | 'xato' | 'tugadi'> {
  const k = kutilgan.get(id)
  if (!k || k.tugash < Date.now() || k.urinish >= URINISH) {
    kutilgan.delete(id)
    return 'tugadi'
  }
  k.urinish++
  const kod = tozaKod(kodIn)
  const raqam = /^\d{6}$/.test(kod)
  const togri = raqam ? teng(kod, k.kod) : await zaxiraIshlat(baza, k.xodim, kod)
  // zaxira kod bazada tekshirilayotganda shu so‘rov boshqa oynada tugagan bo‘lishi mumkin
  if (togri && kutilgan.delete(id)) return { xodim: k.xodim, zaxira: !raqam }
  return k.urinish >= URINISH ? 'tugadi' : 'xato'
}

/* ---------- Zaxira kodlar ---------- */

// 0/O, 1/I/L o‘xshash harflar yo‘q
const HARF = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const tozaKod = (s: string) => s.toUpperCase().replace(/[^0-9A-Z]/g, '')
// kodning o‘zi 49 bitli tasodifiy son: oddiy xesh yetarli
const xesh = (xodim: number, kod: string) => createHash('sha256').update(`zaxira:${xodim}:${kod}`).digest('hex')

/** Ochiq kodlar faqat bir marta ko‘rsatiladi, bazada xeshi turadi */
export function zaxiraYasa(xodim: number): { kodlar: string[]; xeshlar: string[] } {
  const kodlar = Array.from({ length: ZAXIRA_SONI }, () => Array.from({ length: 10 }, () => HARF[randomInt(HARF.length)]).join(''))
  return { kodlar: kodlar.map((k) => `${k.slice(0, 5)}-${k.slice(5)}`), xeshlar: kodlar.map((k) => xesh(xodim, k)) }
}

/** Kod bitta so‘rovda tekshiriladi va o‘chadi: bir vaqtda ikki marta ishlatib bo‘lmaydi */
async function zaxiraIshlat(baza: Baza, xodim: number, kod: string): Promise<boolean> {
  if (kod.length !== 10) return false
  const h = xesh(xodim, kod)
  const r = await baza.execute(sql`UPDATE "users" SET "tg_ikki" = jsonb_set("tg_ikki", '{zaxira}', ("tg_ikki"->'zaxira') - ${h}::text)
    WHERE "id" = ${xodim} AND jsonb_exists("tg_ikki"->'zaxira', ${h}) RETURNING "id"`)
  return r.rows.length > 0
}
