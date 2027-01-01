import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { fakultetGuruhlari } from '@/lib/guvohnoma/kengash-nomi'
import { type Lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { yangiRahbarRaqam } from '@/lib/guvohnoma/raqam'
import { db, drizzle, type Tx } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { koordinatorligi, koordinatormi, koordinatorQulfi } from './bitta'
import { azolikMuddatiniMosla } from '@/lib/guvohnoma/saylangan'
import { yaqinOdam } from './malumot'

/**
 * Yetakchi koordinatorning ma’lumotini o‘zi tahrirlaydi (foydalanuvchi qarori, 2026-12-30), ism va familiyada esa faqat imlo xatosini (2027-01-01):
 * Kengash tasdig‘i kutilmaydi, har bir o‘zgarish eski qiymati bilan jurnalda qoladi.
 */
export type Tuzatish = Partial<Record<'lastName' | 'firstName' | 'patronymic' | 'gender' | 'citizenship' | 'place' | 'direction' | 'faculty' | 'course' | 'major' | 'appointedAt' | 'certValidUntil', string>> & { photo?: number; post?: Lavozim }
/** Guvohnomada yozilgani: o‘zgarsa, yangilangan guvohnoma egasiga qayta yuboriladi */
export const GUVOHNOMADA: readonly string[] = ['lastName', 'firstName', 'patronymic', 'post', 'direction', 'faculty', 'appointedAt', 'photo']

/** Shu OTTda koordinatorlar yozgan fakultetlar: yetakchi boshqa fakultetga ro‘yxatdan biriktiradi */
export async function ottFakultetlari(place: string): Promise<string[]> {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ place: { equals: place } }, { status: { not_equals: 'rad' } }, { faculty: { exists: true } }] }, limit: 500, depth: 0, pagination: false, overrideAccess: true })
  return fakultetGuruhlari(r.docs).map((x) => x.nom)
}

// o‘rin kaliti officer-actions.ts dagi bilan bir xil: harf kattaligi, “fakulteti” so‘zi va belgilar hisobga olinmaydi
const kalit = (x: ReturnType<typeof sql>) => sql`regexp_replace(replace(lower(coalesce(${x}, '')), 'fakulteti', ''), '[^[:alnum:]]', '', 'g')`

export type Raqib = { id: number; name: string; certNo: string | null }
export const birlik = (j: { post: string; direction?: string | null; faculty?: string | null }) => (j.post === 'yonalish' ? j.direction : j.post === 'fakultet' ? j.faculty : [j.direction, j.faculty].filter(Boolean).join(', ')) ?? ''

/**
 * OTTda boshqa amaldagi yetakchi bormi: yetakchi bitta bo‘ladi. Koordinatorlar soni cheklanmaydi (2026-12-30 qarori): bitta
 * yo‘nalish, klub yoki fakultetda bir nechta koordinator bo‘lishi mumkin, har birini yetakchining o‘zi tasdiqlaydi.
 */
export async function orinEgasi(tx: Pick<Tx, 'execute'>, id: number, place: string, post: string, unit: string): Promise<Raqib | null> {
  if (post !== 'yetakchi') return null
  const r = await tx.execute(sql`SELECT "id", "name", "cert_no" FROM "officers" WHERE "id" <> ${id} AND "place" = ${place} AND "post"::text = ${post} AND ${kalit(sql`"unit"`)} = ${kalit(sql`${unit}::text`)}
    AND (("status" = 'qabul' AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})) OR ("status" = 'yangi' AND "leader_review" = 'ha' AND "cert_no" IS NULL))
    ORDER BY "cert_no" NULLS LAST, "id" LIMIT 1`)
  const b = r.rows[0]
  return b ? { id: Number(b.id), name: String(b.name), certNo: b.cert_no ? String(b.cert_no) : null } : null
}

type Ism = { lastName: string; firstName: string }
/** Kengash oxirgi marta ko‘rgan ism. Yetakchining tuzatishlari shu bilan solishtiriladi: oz-ozdan o‘zgartirib, guvohnomani boshqa odam nomiga o‘tkazib bo‘lmaydi */
export const asosiyIsm = (o: Pick<Officer, 'lastName' | 'firstName' | 'tasdiqIsm'>): Ism => {
  const t = o.tasdiqIsm as Partial<Ism> | null | undefined
  return { lastName: t?.lastName || o.lastName, firstName: t?.firstName || o.firstName }
}
export const ISM_UZOQ = 'Yangi ism Kengash tasdiqlagan ismdan juda farq qiladi.'

/**
 * Bitta tranzaksiyada: OTT bo‘yicha navbat (guvohnoma berish bilan umumiy qulf) va yozish. Har bir faoliyat turining
 * raqamlari alohida sanaladi: turi o‘zgarsa, guvohnoma yangi raqam oladi, sahifasi va QR kodi o‘sha qoladi.
 * `kim` — kengash: ism cheklanmaydi va tasdiqlangan hisoblanadi. Yetakchining ism tuzatishi shu yerda, yozish bilan bitta qulf ostida tekshiriladi.
 */
export async function koordinatorTuzat(o: Officer, t: Tuzatish, kim: 'yetakchi' | 'kengash' = 'yetakchi'): Promise<{ ok: true; raqam: string } | { ok: false; band?: Raqib; xato?: string }> {
  const n = { ...o, ...t }
  const name = [n.lastName, n.firstName, n.patronymic].filter(Boolean).join(' ')
  // yetakchida birlik yo‘q, hududiy koordinatorda u guruh nomi: ikkalasi ham o‘zgarmaydi
  const unit = YETAKCHI_KORADI.includes(n.post) ? birlik(n) : (o.unit ?? '')
  const turi = n.post !== o.post
  const natija = await (await drizzle()).transaction(async (tx) => {
    for (const p of [...new Set([o.place, n.place])].sort()) await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${p}`}))`)
    if (n.post !== 'hududiy' && (turi || 'direction' in t || 'faculty' in t || 'place' in t)) {
      const band = await orinEgasi(tx, o.id, n.place, n.post, unit)
      if (band) return { ok: false as const, band }
    }
    if (turi && typeof o.tgChat === 'number') {
      const b = await tx.execute(sql`SELECT "cert_no" FROM "officers" WHERE "id" <> ${o.id} AND "tg_chat_id" = ${o.tgChat} AND "post"::text = ${n.post} AND "status" = 'qabul' AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()}) LIMIT 1`)
      if (b.rows[0]) return { ok: false as const, xato: `Bu odamda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${b.rows[0].cert_no}.` }
    }
    if (turi && koordinatormi(n.post)) {
      await koordinatorQulfi(tx)
      const b = await koordinatorligi({ chat: typeof o.tgChat === 'number' ? o.tgChat : null, phone: null, bundan: o.id }, 'amalda', { tx })
      if (b) return { ok: false as const, xato: `Bu odamda boshqa koordinator guvohnomasi ham bor: ${b.certNo}. Bir vaqtda bitta koordinatorlik mumkin.` }
    }
    // satr band qilingandan keyingina yangi raqam olinadi: raqamlar bekorga sarflanmaydi
    const q = await tx.execute(sql`SELECT "last_name" AS f, "first_name" AS i, "tasdiq_ism" AS t FROM "officers" WHERE "id" = ${o.id} AND "place" = ${o.place} AND "status" = 'qabul' AND "cert_revoked_at" IS NULL AND "updated_at" = ${o.updatedAt}::timestamptz FOR UPDATE`)
    if (!q.rows.length) return { ok: false as const }
    const h = q.rows[0] as { f: string; i: string; t: Ism | null }
    let tasdiq = h.t
    if (n.lastName !== h.f || n.firstName !== h.i) {
      const asos = asosiyIsm({ lastName: h.f, firstName: h.i, tasdiqIsm: h.t as never })
      if (kim === 'yetakchi' && !yaqinOdam(asos, n)) return { ok: false as const, xato: ISM_UZOQ }
      tasdiq = kim === 'kengash' ? null : asos
    }
    const raqam = turi ? await yangiRahbarRaqam({ db: { drizzle: tx } } as unknown as Payload, n.post, Number(bugunSana().slice(0, 4))) : o.certNo!
    await tx.execute(sql`UPDATE "officers" SET "last_name" = ${n.lastName}, "first_name" = ${n.firstName}, "tasdiq_ism" = ${tasdiq ? JSON.stringify(tasdiq) : null}::jsonb, "patronymic" = ${n.patronymic || null}, "name" = ${name}, "direction" = ${n.direction || null}, "faculty" = ${n.faculty || null},
      "post" = ${n.post}::"enum_officers_post", "cert_no" = ${raqam}, "unit" = ${unit || null}, "course" = ${n.course || null}, "major" = ${n.major || null},
      "place" = ${n.place}, "citizenship" = ${n.citizenship || null}::"enum_officers_citizenship", "gender" = ${n.gender || null}::"enum_officers_gender", "appointed_at" = ${n.appointedAt}, "cert_valid_until" = ${n.certValidUntil ?? null}, "photo_id" = ${typeof n.photo === 'object' ? (n.photo?.id ?? null) : (n.photo ?? null)}, "updated_at" = now()
      WHERE "id" = ${o.id}`)
    return { ok: true as const, raqam }
  })
  // vakolat muddati o‘zgarsa, a’zolik muddati ham moslanadi
  if (natija.ok) await azolikMuddatiniMosla(o.tgChat)
  return natija
}
