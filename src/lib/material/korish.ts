import 'server-only'

import { createHash, randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { drizzle } from '@/lib/tgchat/yozish'

/** `ulash` — yangilikni ulashish: Telegram, Facebook, havolani nusxalash yoki telefonning ulashish oynasi */
export type KorishTuri = 'news' | 'albums' | 'videos' | 'ulash'
/** Qidiruv va monitoring robotlari sanalmaydi */
const ROBOT = /bot|crawl|spider|slurp|preview|monitor|curl|wget|python|axios|node-fetch|headless|lighthouse|facebookexternalhit|telegrambot|whatsapp/i
const KOP = 60 // bitta manzildan bitta materialga kuniga: OTT tarmog‘ida ko‘p odam bitta manzildan chiqadi

type G = { __korish?: { kun: string; tuz: string; bor: Set<string>; manzil: Map<string, number> } }
/** Belgilar faqat xotirada va bir kun: kun almashsa, tuz ham, belgilar ham yo‘q qilinadi */
function bugun() {
  const g = globalThis as G
  const kun = new Date(Date.now() + 5 * 3_600_000).toISOString().slice(0, 10)
  if (g.__korish?.kun !== kun) g.__korish = { kun, tuz: randomBytes(32).toString('hex'), bor: new Set(), manzil: new Map() }
  return g.__korish
}

/** Bir qurilma bitta materialni kuniga bir marta ko‘radi (ulashish ham kuniga bir marta). Qaytadi: sanaldimi */
export async function korildi(tur: KorishTuri, id: number, ip: string, ua: string): Promise<boolean> {
  if (!ua || ua.length < 20 || ROBOT.test(ua)) return false
  const x = bugun()
  const h = (...p: string[]) => createHash('sha256').update([x.tuz, tur, id, ...p].join('|')).digest('base64url').slice(0, 22)
  const [odam, manzil] = [h(ip, ua), h(ip)]
  const n = x.manzil.get(manzil) ?? 0
  if (x.bor.has(odam) || n >= KOP || x.bor.size > 400_000) return false
  x.bor.add(odam)
  x.manzil.set(manzil, n + 1)
  await (await drizzle()).execute(sql`INSERT INTO "content_views" ("key", "total", "updated_at", "created_at") VALUES (${`${tur}:${id}`}, 1, now(), now()) ON CONFLICT ("key") DO UPDATE SET "total" = "content_views"."total" + 1, "updated_at" = now()`)
  return true
}

export async function korishlar(kalitlar: string[]): Promise<Map<string, number>> {
  if (!kalitlar.length) return new Map()
  const r = await (await drizzle()).execute(sql`SELECT "key", "total" FROM "content_views" WHERE "key" IN (${sql.join(kalitlar.map((k) => sql`${k}`), sql`, `)})`)
  return new Map(r.rows.map((x) => [String(x.key), Number(x.total)]))
}

/** Yangiliklarning ko‘rish va ulashish soni: id → sonlar */
export async function yangilikSonlari(ids: number[]): Promise<Map<number, { koris: number; ulash: number }>> {
  const k = await korishlar(ids.flatMap((i) => [`news:${i}`, `ulash:${i}`]))
  return new Map(ids.map((i) => [i, { koris: k.get(`news:${i}`) ?? 0, ulash: k.get(`ulash:${i}`) ?? 0 }]))
}

/** Kartalarga ko‘rishlar sonini qo‘shadi */
export async function korishBilan<T extends { id: number }>(l: T[]): Promise<(T & { korish: number })[]> {
  const k = await korishlar(l.map((x) => `news:${x.id}`))
  return l.map((x) => ({ ...x, korish: k.get(`news:${x.id}`) ?? 0 }))
}
