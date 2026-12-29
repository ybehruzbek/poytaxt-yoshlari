import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { fakultetGuruhlari } from '@/lib/guvohnoma/kengash-nomi'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

/** Yetakchi o‘zi tuzatadigan maydonlar: Kengash tasdig‘i kutilmaydi, o‘zgarish jurnalda qoladi */
export type Tuzatish = Partial<Record<'lastName' | 'firstName' | 'patronymic' | 'direction' | 'faculty' | 'course' | 'major', string>>
/** Guvohnomada yozilgani: o‘zgarsa, yangilangan guvohnoma egasiga qayta yuboriladi */
export const GUVOHNOMADA: readonly string[] = ['lastName', 'firstName', 'patronymic', 'direction', 'faculty']

/** Shu OTTda koordinatorlar yozgan fakultetlar: yetakchi boshqa fakultetga ro‘yxatdan biriktiradi */
export async function ottFakultetlari(place: string): Promise<string[]> {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ place: { equals: place } }, { status: { not_equals: 'rad' } }, { faculty: { exists: true } }] }, limit: 500, depth: 0, pagination: false, overrideAccess: true })
  return fakultetGuruhlari(r.docs).map((x) => x.nom)
}

const ISMI = ['lastName', 'firstName', 'patronymic'] as const
/**
 * Kengash oxirgi marta tasdiqlagan ism. Yetakchining o‘z tuzatishlari jurnaldan orqaga qaytariladi: imlo farqi shu ismga nisbatan
 * o‘lchanadi, aks holda har safar ikki harfdan almashtirib, guvohnomani boshqa odamga o‘tkazish mumkin bo‘lar edi.
 */
export async function tasdiqlanganIsm(o: Officer): Promise<{ lastName: string; firstName: string; patronymic: string }> {
  const n = { lastName: o.lastName, firstName: o.firstName, patronymic: o.patronymic ?? '' }
  const r = await (await db()).find({ collection: 'leader-requests', where: { and: [{ target: { equals: o.id } }, { kind: { equals: 'koordinator' } }, { status: { in: ['bajarildi', 'qabul'] } }] }, limit: 1000, depth: 0, pagination: false, overrideAccess: true })
  const vaqt = (x: (typeof r.docs)[number]) => Date.parse((x.status === 'qabul' && x.decidedAt) || x.createdAt)
  // yangisidan eskisiga: Kengash ismni tasdiqlagan joyda to‘xtaydi
  for (const x of r.docs.sort((a, b) => vaqt(b) - vaqt(a) || b.id - a.id)) {
    const f = ((Array.isArray(x.data) ? x.data : []) as { k: string; eski: string }[]).filter((d) => (ISMI as readonly string[]).includes(d.k))
    if (x.status === 'qabul' && f.length) break
    if (x.status === 'bajarildi') for (const d of f) n[d.k as (typeof ISMI)[number]] = d.eski
  }
  return n
}

// o‘rin kaliti officer-actions.ts dagi bilan bir xil: harf kattaligi, “fakulteti” so‘zi va belgilar hisobga olinmaydi
const kalit = (x: ReturnType<typeof sql>) => sql`regexp_replace(replace(lower(coalesce(${x}, '')), 'fakulteti', ''), '[^[:alnum:]]', '', 'g')`

/**
 * Bitta tranzaksiyada: OTT bo‘yicha navbat (guvohnoma berish bilan umumiy qulf), o‘rin bandligi va yozish.
 * Bitta fakultetda ikki bosh koordinator yoki bitta yo‘nalishda ikki kishi bo‘lib qolmaydi.
 */
export async function koordinatorTuzat(o: Officer, t: Tuzatish): Promise<{ ok: true } | { ok: false; band?: string; kutmoqda?: true }> {
  const n = { ...o, ...t }
  const name = [n.lastName, n.firstName, n.patronymic].filter(Boolean).join(' ')
  const unit = o.post === 'yonalish' ? n.direction : o.post === 'fakultet' ? n.faculty : [n.direction, n.faculty].filter(Boolean).join(', ')
  return (await drizzle()).transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${o.place}`}))`)
    if (ISMI.some((k) => k in t)) {
      // Kengash shu odamning suratini yoki ismini ko‘rib turganda ism ostidan o‘zgarib qolmasin (sorovOch bilan umumiy qulf)
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`yetakchi-sorov:${o.id}`}))`)
      const k = await tx.execute(sql`SELECT 1 FROM "leader_requests" WHERE "target_id" = ${o.id} AND "status" = 'kutmoqda' LIMIT 1`)
      if (k.rows.length) return { ok: false as const, kutmoqda: true as const }
    }
    if ('direction' in t || 'faculty' in t) {
      const b = await tx.execute(sql`SELECT "name", "cert_no" FROM "officers" WHERE "id" <> ${o.id} AND "place" = ${o.place} AND "post"::text = ${o.post} AND "status" = 'qabul' AND "cert_revoked_at" IS NULL
        AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()}) AND ${kalit(sql`"unit"`)} = ${kalit(sql`${unit ?? ''}::text`)} LIMIT 1`)
      if (b.rows[0]) return { ok: false as const, band: `${b.rows[0].name}, ${b.rows[0].cert_no}` }
    }
    const r = await tx.execute(sql`UPDATE "officers" SET "last_name" = ${n.lastName}, "first_name" = ${n.firstName}, "patronymic" = ${n.patronymic || null}, "name" = ${name}, "direction" = ${n.direction || null}, "faculty" = ${n.faculty || null},
      "unit" = ${unit || null}, "course" = ${n.course || null}, "major" = ${n.major || null}, "updated_at" = now()
      WHERE "id" = ${o.id} AND "place" = ${o.place} AND "status" = 'qabul' AND "cert_revoked_at" IS NULL AND "updated_at" = ${o.updatedAt}::timestamptz RETURNING "id"`)
    return r.rows.length ? { ok: true as const } : { ok: false as const }
  })
}
