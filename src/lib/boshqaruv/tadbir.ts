import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { qrHavola } from '@/lib/guvohnoma/chizish'
import { JAVOBI, type Vazifa } from '@/lib/tadbir/ball'
import { davomatVaqti, obro, oluvchilar, tadbirOl } from '@/lib/tadbir/baza'
import { zalKodi } from '@/lib/tadbir/kod'
import { zalHavolasi } from '@/lib/tadbir/xabar'
import { drizzle } from '@/lib/tgchat/yozish'
import type { Meet } from '@/payload-types'

const n = (x: unknown) => Number(x ?? 0)
export type TadbirSon = { id: number; title: string; start: string; place: string; status: Meet['status']; taklif: number; boradi: number; navbat: number; keldi: number }
export async function tadbirlar(): Promise<TadbirSon[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."id", m."title", m."start", m."place", m."status"::text AS status, count(p."id") taklif, count(*) FILTER (WHERE p."status" = 'boradi') boradi, count(*) FILTER (WHERE p."status" = 'navbat') navbat, count(p."came_at") keldi
    FROM "meets" m LEFT JOIN "meet_people" p ON p."meet_id" = m."id" GROUP BY m."id" ORDER BY m."start" DESC LIMIT 200`)
  return r.rows.map((x) => ({ id: n(x.id), title: String(x.title), start: new Date(String(x.start)).toISOString(), place: String(x.place), status: x.status as Meet['status'], taklif: n(x.taklif), boradi: n(x.boradi), navbat: n(x.navbat), keldi: n(x.keldi) }))
}

export type Qatnashchi = { id: number; ism: string; joy: string; tel: string; holat: keyof typeof JAVOBI; keldi: string; qanday: string; vazifa: Vazifa; soat: number; skaner: boolean; chaqirgan: string; chaqirganId: number; baho: number; fikr: string; azo: boolean }
export async function qatnashchilar(id: number): Promise<Qatnashchi[]> {
  // ism bazadagi guvohnomadan olinadi: taklif olgan, lekin hali javob bermagan odam ham ism bilan ko‘rinadi
  const r = await (await drizzle()).execute(sql`SELECT p."id", p."status"::text AS status, p."came_at", p."came_how"::text AS how, p."role"::text AS role, p."hours", p."scanner", p."inviter_id", p."rating", p."feedback",
      COALESCE(p."name", a."name", o."name", t."name") ism, COALESCE(p."place", a."place", o."place") joy, COALESCE(p."phone", t."phone") tel, COALESCE(ia."name", io."name", i."name", it."name") chaqirgan, COALESCE(a."name", o."name") IS NOT NULL azo
    FROM "meet_people" p LEFT JOIN "tg_chats" t ON t."id" = p."chat_id"
      LEFT JOIN LATERAL (SELECT "name", "place" FROM "memberships" WHERE "tg_chat_id" = p."chat_id" AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL ORDER BY "id" DESC LIMIT 1) a ON true
      LEFT JOIN LATERAL (SELECT "name", "place" FROM "officers" WHERE "tg_chat_id" = p."chat_id" AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL ORDER BY "id" DESC LIMIT 1) o ON true
      LEFT JOIN "meet_people" i ON i."key" = p."meet_id" || ':' || p."inviter_id"
      LEFT JOIN "tg_chats" it ON it."id" = p."inviter_id"
      LEFT JOIN LATERAL (SELECT "name" FROM "memberships" WHERE "tg_chat_id" = p."inviter_id" AND "cert_no" IS NOT NULL ORDER BY "id" DESC LIMIT 1) ia ON true
      LEFT JOIN LATERAL (SELECT "name" FROM "officers" WHERE "tg_chat_id" = p."inviter_id" AND "cert_no" IS NOT NULL ORDER BY "id" DESC LIMIT 1) io ON true
    WHERE p."meet_id" = ${id} ORDER BY p."came_at" DESC NULLS LAST, array_position(ARRAY['boradi', 'navbat', 'taklif', 'bormaydi'], p."status"::text), ism LIMIT 10000`)
  const QANDAY: Record<string, string> = { qr: 'Kodi skanerlandi', zal: 'Zaldagi QR kod', qolda: 'Qo‘lda' }
  return r.rows.map((x) => ({
    id: n(x.id), ism: String(x.ism ?? 'Ismi yozilmagan'), joy: String(x.joy ?? ''), tel: String(x.tel ?? ''), holat: x.status as Qatnashchi['holat'], keldi: x.came_at ? new Date(String(x.came_at)).toISOString() : '', qanday: QANDAY[String(x.how)] ?? '',
    vazifa: x.role as Vazifa, soat: n(x.hours), skaner: !!x.scanner, chaqirgan: x.inviter_id ? String(x.chaqirgan ?? 'Ismi yozilmagan') : '', chaqirganId: n(x.inviter_id), baho: n(x.rating), fikr: String(x.feedback ?? ''), azo: !!x.azo,
  }))
}
/** Kim orqasidan necha kishi: javob bergani va haqiqatan kelgani */
export function chaqirganlar(l: Qatnashchi[]): { id: number; ism: string; jami: number; boradi: number; keldi: number }[] {
  const m = new Map<number, { id: number; ism: string; jami: number; boradi: number; keldi: number }>()
  for (const x of l) {
    if (!x.chaqirganId) continue // ism emas, hisob bo‘yicha: ismdoshlar qo‘shilib ketmaydi
    const q = m.get(x.chaqirganId) ?? { id: x.chaqirganId, ism: x.chaqirgan, jami: 0, boradi: 0, keldi: 0 }
    q.jami++
    if (x.holat === 'boradi') q.boradi++
    if (x.keldi) q.keldi++
    m.set(x.chaqirganId, q)
  }
  return [...m.values()].sort((a, b) => b.keldi - a.keldi || b.boradi - a.boradi)
}
export const taklifSoni = async (t: Meet) => (await oluvchilar(t)).length

/** Zaldagi ekran: har 30 soniyada almashadigan QR kod va kelganlar soni */
export async function ekran(id: number): Promise<{ qr: string; keldi: number; title: string } | null> {
  const t = await tadbirOl(id)
  if (!t) return null
  const ochiq = davomatVaqti(t) && ['ochiq', 'yopiq'].includes(t.status)
  const r = await (await drizzle()).execute(sql`SELECT count(*) n FROM "meet_people" WHERE "meet_id" = ${id} AND "came_at" IS NOT NULL`)
  return { title: t.title, keldi: n(r.rows[0].n), qr: ochiq ? `data:image/svg+xml;base64,${qrHavola(await zalHavolasi(id, zalKodi(t.secret, id)), 720).toString('base64')}` : '' }
}

export type ReytingQator = Awaited<ReturnType<typeof obro>>[number] & { orin: number; ism: string; joy: string }
export async function obroReytingi(hammasi: boolean): Promise<ReytingQator[]> {
  const l = (await obro({ hammasi })).filter((x) => x.ball > 0).slice(0, 500)
  if (!l.length) return []
  const r = await (await drizzle()).execute(sql`SELECT t."id", COALESCE(a."name", o."name", p."name", t."name") ism, COALESCE(a."place", o."place", p."place") joy FROM "tg_chats" t
    LEFT JOIN LATERAL (SELECT "name", "place" FROM "memberships" WHERE "tg_chat_id" = t."id" AND "cert_no" IS NOT NULL ORDER BY "id" DESC LIMIT 1) a ON true
    LEFT JOIN LATERAL (SELECT "name", "place" FROM "officers" WHERE "tg_chat_id" = t."id" AND "cert_no" IS NOT NULL ORDER BY "id" DESC LIMIT 1) o ON true
    LEFT JOIN LATERAL (SELECT "name", "place" FROM "meet_people" WHERE "chat_id" = t."id" AND "name" IS NOT NULL ORDER BY "id" DESC LIMIT 1) p ON true
    WHERE t."id" IN (${sql.join(l.map((x) => sql`${x.chat}`), sql`, `)})`)
  const kim = new Map(r.rows.map((x) => [n(x.id), x]))
  return l.map((x) => ({ ...x, orin: l.filter((y) => y.ball > x.ball).length + 1, ism: String(kim.get(x.chat)?.ism ?? 'Ismi yozilmagan'), joy: String(kim.get(x.chat)?.joy ?? '') }))
}
