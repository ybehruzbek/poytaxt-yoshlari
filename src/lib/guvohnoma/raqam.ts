import 'server-only'

import { randomBytes, randomInt } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

/**
 * Navbatdagi guvohnoma raqami: 2026-00001. Har yili 1 dan boshlanadi. Bitta SQL amali bilan oshiriladi —
 * bir vaqtda kelgan arizalarga bir xil raqam tushmaydi; o‘chirilgan guvohnoma raqami qayta berilmaydi.
 */
export async function yangiRaqam(payload: Payload, yil: number): Promise<string> {
  return `${yil}-${String(await keyingi(payload, yil)).padStart(5, '0')}`
}

/** Volontyor guvohnomasi raqami: V-2026-0001. Hisoblagichi alohida (jadvaldagi kaliti 10000 + yil) */
export const yangiVolRaqam = async (payload: Payload, yil: number) => `V-${yil}-${String(await keyingi(payload, 10000 + yil)).padStart(4, '0')}`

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
