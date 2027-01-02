import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Where } from 'payload'

import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { drizzle } from '@/lib/tgchat/yozish'

/** Odamlar ro‘yxatlari (a’zolar, volontyorlar, yetakchilar, koordinatorlar) uchun umumiy saralash va sonlar */
const TARTIB: Record<string, string> = { ism: 'name', ism_teskari: '-name', joy: 'place,name', eski: 'id' }
export const tartibTanlovi = [{ v: 'ism', t: 'Ismi bo‘yicha' }, { v: 'joy', t: 'Tashkiloti bo‘yicha' }, { v: 'eski', t: 'Eskisi avval' }]
export const tartibOl = (v: unknown, asosiy: string) => (typeof v === 'string' && Object.hasOwn(TARTIB, v) ? TARTIB[v] : asosiy)
export const suratTanlovi = [{ v: 'bor', t: 'Surati bor' }, { v: 'yoq', t: 'Surati yo‘q' }]
export const suratSharti = (v: unknown): Where[] => (v === 'bor' ? [{ photo: { exists: true } }] : v === 'yoq' ? [{ photo: { exists: false } }] : [])

export type OdamSoni = { azo: number; volontyor: number; yetakchi: number; yonalish: number; fakultet: number; fakyonalish: number; hududiy: number }
/** Faqat amaldagi guvohnomalar sanaladi: har bir ro‘yxatda bir xil qoida */
export async function odamSonlari(): Promise<OdamSoni> {
  const b = bugunSana()
  const r = await (await drizzle()).execute(sql`SELECT (SELECT count(*) FROM "memberships" WHERE ${amaldagiAzo()})::int AS azo,
    (SELECT count(*) FROM "volunteers" WHERE "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul' AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${b}))::int AS volontyor,
    (count(*) FILTER (WHERE "post" = 'yetakchi'))::int AS yetakchi, (count(*) FILTER (WHERE "post" = 'yonalish'))::int AS yonalish, (count(*) FILTER (WHERE "post" = 'fakultet'))::int AS fakultet,
    (count(*) FILTER (WHERE "post" = 'fakyonalish'))::int AS fakyonalish, (count(*) FILTER (WHERE "post" = 'hududiy'))::int AS hududiy
    FROM "officers" WHERE "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status" = 'qabul' AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${b})`)
  return r.rows[0] as OdamSoni
}
