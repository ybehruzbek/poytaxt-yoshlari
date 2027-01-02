import 'server-only'

import { randomBytes, randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import type { Lavozim } from './lavozim'

/**
 * Navbatdagi guvohnoma raqami: 2026-00001. Har yili 1 dan boshlanadi. Bitta SQL amali bilan oshiriladi —
 * bir vaqtda kelgan arizalarga bir xil raqam tushmaydi; o‘chirilgan guvohnoma raqami qayta berilmaydi.
 */
export async function yangiRaqam(payload: Payload, yil: number): Promise<string> {
  return `${yil}-${String(await keyingi(payload, yil)).padStart(5, '0')}`
}

/** Volontyor guvohnomasi raqami: V-2026-0001. Hisoblagichi alohida (jadvaldagi kaliti 10000 + yil) */
export const yangiVolRaqam = async (payload: Payload, yil: number) => `V-${yil}-${String(await keyingi(payload, 10000 + yil)).padStart(4, '0')}`

/**
 * Yetakchi va koordinatorlar guvohnomasi a’zolarnikidan alohida ro‘yxatda, har bir faoliyat turi o‘z sanog‘ida: Y-2026-0001.
 * Son — `cert_counters` dagi kalit asosi (asos + yil).
 */
const RAHBAR: Record<Lavozim, [string, number]> = { yetakchi: ['Y', 20000], yonalish: ['YK', 30000], fakultet: ['FK', 40000], fakyonalish: ['FYK', 50000], hududiy: ['HK', 60000] }
export const yangiRahbarRaqam = async (payload: Payload, post: Lavozim, yil: number) => `${RAHBAR[post][0]}-${yil}-${String(await keyingi(payload, RAHBAR[post][1] + yil)).padStart(4, '0')}`

/** Talabalar tuzilmasi, uning rahbari va a’zosi guvohnomalari: T-2027-0001, TR-2027-0001, TA-2027-00001 */
const TUZILMA = { tuzilma: ['T', 70000, 4], rahbar: ['TR', 80000, 4], azo: ['TA', 90000, 5] } as const
export const yangiTuzilmaRaqam = async (payload: Payload, tur: keyof typeof TUZILMA, yil: number) => `${TUZILMA[tur][0]}-${yil}-${String(await keyingi(payload, TUZILMA[tur][1] + yil)).padStart(TUZILMA[tur][2], '0')}`

async function keyingi(payload: Payload, kalit: number): Promise<number> {
  const db = (payload.db as unknown as { drizzle: { execute: (q: unknown) => Promise<{ rows: { last: string | number }[] }> } }).drizzle
  const r = await db.execute(sql`
    INSERT INTO "cert_counters" ("year", "last", "updated_at", "created_at") VALUES (${kalit}, 1, now(), now())
    ON CONFLICT ("year") DO UPDATE SET "last" = "cert_counters"."last" + 1, "updated_at" = now()
    RETURNING "last"`)
  return Number(r.rows[0].last)
}

/** A’zoning shaxsiy sahifasi kaliti: 192 bit, taxmin qilib bo‘lmaydi */
export const yangiToken = () => randomBytes(24).toString('base64url')

/** QR koddagi tekshiruv kodi: 12 belgi (~59 bit), o‘xshash belgilarsiz (0/O, 1/I/L yo‘q) */
const BELGI = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const yangiKod = () => Array.from({ length: 12 }, () => BELGI[randomInt(BELGI.length)]).join('')
