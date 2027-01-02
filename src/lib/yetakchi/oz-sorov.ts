import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { LeaderRequest, Officer } from '@/payload-types'

import type { Farq } from './malumot'
import { ozgarishXabari } from './orin'
import { koordinatorTop } from './sorov'
import { asosiyIsm, GUVOHNOMADA, ISM_UZOQ, koordinatorTuzat } from './tuzatish'
import { yaqinOdam } from './malumot'

/**
 * Koordinator o‘z ma’lumotini kabinetida o‘zi to‘g‘rilaydi (foydalanuvchi qarori, 2027-01-02). So‘rov avval OTT yetakchisiga boradi
 * (status “yetakchida”), yetakchisi yo‘q bo‘lsa yoki ism boshqa odamnikiga o‘xshasa — Kengashga (“kutmoqda”). Tasdiqlangunga qadar guvohnoma o‘zgarmaydi.
 */
export const OZI_TUZATADI = ['lastName', 'firstName', 'patronymic', 'direction', 'faculty', 'course', 'major'] as const
type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const chati = (o: Pick<Officer, 'tgChat'>) => (typeof o.tgChat === 'number' ? o.tgChat : (o.tgChat?.id ?? null))

export const ochiqSorovim = async (target: number): Promise<LeaderRequest | null> =>
  (await (await db()).find({ collection: 'leader-requests', where: { and: [{ target: { equals: target } }, { kind: { equals: 'koordinator' } }, { egasi: { equals: true } }, { status: { in: ['yetakchida', 'kutmoqda'] } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null

/** Yangi so‘rov avvalgi ko‘rilmaganining o‘rniga yoziladi: bitta odamda bitta ochiq so‘rov */
export async function ozSorovOch(o: Officer, data: Farq[]): Promise<{ kimga: 'yetakchi' | 'kengash' } | { xato: string }> {
  const n = { ...o, ...Object.fromEntries(data.map((d) => [d.k, d.yangi])) }
  const y = await amaldagiYetakchi(o.place)
  const uzoq = !yaqinOdam(asosiyIsm(o), { lastName: n.lastName, firstName: n.firstName })
  const kimga = y && !uzoq ? ('yetakchi' as const) : ('kengash' as const)
  const ok = await (await drizzle()).transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`yetakchi-sorov:${o.id}`}))`)
    await tx.execute(sql`DELETE FROM "leader_requests" WHERE "target_id" = ${o.id} AND "egasi" AND "status"::text IN ('yetakchida', 'kutmoqda')`)
    if ((await tx.execute(sql`SELECT 1 FROM "leader_requests" WHERE "target_id" = ${o.id} AND "status"::text = 'kutmoqda' LIMIT 1`)).rows.length) return false
    await tx.execute(sql`INSERT INTO "leader_requests" ("kind", "status", "egasi", "place", "target_id", "target_name", "data", "updated_at", "created_at")
      VALUES ('koordinator', ${kimga === 'yetakchi' ? 'yetakchida' : 'kutmoqda'}::"enum_leader_requests_status", true, ${o.place}, ${o.id}, ${o.name}, ${JSON.stringify(data)}::jsonb, now(), now())`)
    return true
  })
  if (!ok) return { xato: 'Siz haqingizda Kengash ko‘rib chiqayotgan boshqa so‘rov bor. U hal bo‘lgach, qayta yuboring.' }
  const yc = y && chati(y)
  if (kimga === 'yetakchi' && yc) await xabarBer(yc, `Koordinator ${o.name} guvohnomasidagi ma’lumotni to‘g‘rilashni so‘radi:\n${data.map((d) => `${d.t}: ${d.eski || 'ko‘rsatilmagan'} → ${d.yangi || 'olib tashlansin'}`).join('\n')}\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi/koordinatorlar`)
  return { kimga }
}

export const ozSorovlari = async (place: string): Promise<LeaderRequest[]> =>
  (await (await db()).find({ collection: 'leader-requests', where: { and: [{ place: { equals: place } }, { egasi: { equals: true } }, { status: { equals: 'yetakchida' } }] }, sort: 'createdAt', limit: 200, depth: 0, pagination: false, overrideAccess: true })).docs

/** Yetakchining qarori. So‘rov bitta amal bilan band qilinadi: ikki marta bosilsa ham bir marta bajariladi */
export async function ozSorovHal(y: Officer, id: number, ha: boolean, sabab: string): Promise<R & { keyin?: () => Promise<unknown> }> {
  if (!Number.isSafeInteger(id)) return xato('Noto‘g‘ri so‘rov.')
  const d = await drizzle()
  const b = await d.execute(sql`UPDATE "leader_requests" SET "status" = ${ha ? 'bajarildi' : 'rad'}::"enum_leader_requests_status", "leader_id" = ${y.id}, "answer" = ${ha ? null : sabab}, "decided_by" = ${`Yetakchi: ${y.name}`}, "decided_at" = now(), "updated_at" = now()
    WHERE "id" = ${id} AND "place" = ${y.place} AND "egasi" AND "status"::text = 'yetakchida' RETURNING "target_id" AS target, "data"`)
  const s = b.rows[0] as { target: number; data: Farq[] } | undefined
  if (!s) return xato('Bu so‘rov allaqachon ko‘rib chiqilgan.')
  const qaytar = (status: 'yetakchida' | 'kutmoqda') => d.execute(sql`UPDATE "leader_requests" SET "status" = ${status}::"enum_leader_requests_status", "leader_id" = NULL, "decided_by" = NULL, "decided_at" = NULL, "updated_at" = now() WHERE "id" = ${id}`)
  const o = await koordinatorTop(y, Number(s.target))
  if (!o) return xato('Koordinatorning guvohnomasi endi amalda emas.')
  const chat = chati(o)
  if (!ha) return { ok: true, message: 'So‘rov rad etildi, sababi koordinatorga yuboriladi.', keyin: async () => void (chat && (await xabarBer(chat, `Ma’lumotni to‘g‘rilash so‘rovingiz rad etildi.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nYoshlar yetakchingiz: ${y.name}.`))) }
  const l = s.data.filter((x) => (OZI_TUZATADI as readonly string[]).includes(x.k))
  // so‘rovdan keyin ma’lumot o‘zgargan bo‘lsa, eskirgan so‘rov qo‘llanmaydi
  if (l.some((x) => (x.eski ?? '') !== String(o[x.k as keyof Officer] ?? '').replace(/\s+/g, ' ').trim())) {
    await d.execute(sql`UPDATE "leader_requests" SET "status" = 'rad', "answer" = 'Ma’lumot shu orada o‘zgargan' WHERE "id" = ${id}`)
    return xato('So‘rov yuborilgandan keyin ma’lumot o‘zgargan. Koordinator kerak bo‘lsa, qayta yuboradi.')
  }
  try {
    const r = await koordinatorTuzat(o, Object.fromEntries(l.map((x) => [x.k, x.yangi])))
    if (!r.ok) {
      if (r.xato === ISM_UZOQ) return (await qaytar('kutmoqda'), { ok: true, message: 'Ism juda farq qilgani uchun so‘rov Kengashga yuborildi.' })
      await qaytar('yetakchida')
      return xato(r.xato ?? 'Ma’lumot shu orada o‘zgardi. Sahifani yangilang.')
    }
    return { ok: true, message: 'Tasdiqlandi. Yangilangan ma’lumot koordinatorga yuboriladi.', keyin: () => ozgarishXabari(y, o, l, l.some((x) => GUVOHNOMADA.includes(x.k)), r.raqam) }
  } catch (e) {
    await qaytar('yetakchida')
    throw e
  }
}
