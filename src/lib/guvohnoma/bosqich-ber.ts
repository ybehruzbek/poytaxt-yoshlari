import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { anketaOl, anketaSorov, anketaYetarli, anketaYoqilgan, SOROV_MATNI } from '@/lib/anketa/baza'
import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { guvohnomaYubor } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { type Daraja, DARAJALAR, darajaNomi, isDaraja } from './daraja'

const TARTIB = () => sql`ARRAY[${sql.join(DARAJALAR.map((d) => sql`${d.v}`), sql`, `)}]::text[]`
/** Ariza hali hal qilinmagan, guvohnoma amalda va so‘ralgan bosqich hozirgidan yuqori */
const MUMKIN = (id: number) => sql`q."id" = ${id} AND q."status"::text IN ('yangi', 'tavsiya', 'anketa') AND m."id" = q."member_id" AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND m."status" <> 'rad'
  AND array_position(${TARTIB()}, COALESCE(m."level"::text, ${DARAJALAR[0].v})) < array_position(${TARTIB()}, q."level"::text)`

/** Bosqich beriladi. Ariza va a’zolik bitta amalda yangilanadi: tugma ikki marta bosilsa ham guvohnoma bir marta ketadi */
export async function bosqichYoz(id: number): Promise<{ azo: number; daraja: Daraja } | null> {
  const r = await (await drizzle()).execute(sql`WITH a AS (
      UPDATE "level_requests" q SET "status" = 'qabul', "open_key" = NULL, "updated_at" = now() FROM "memberships" m WHERE ${MUMKIN(id)} RETURNING q."member_id", q."level"::text AS l)
    UPDATE "memberships" m SET "level" = a.l::"enum_memberships_level", "level_at" = now(), "level_allow" = NULL, "level_allow_at" = NULL, "level_allow_by" = NULL, "updated_at" = now() FROM a WHERE m."id" = a."member_id" RETURNING m."id", a.l`)
  const x = r.rows[0] as { id: number; l: string } | undefined
  return x && isDaraja(x.l) ? { azo: Number(x.id), daraja: x.l } : null
}
/** Administrator bosqichni guvohnomaning o‘zidan beradi. Shu yoki undan past bosqichga ochiq turgan arizalar ham yopiladi: aks holda ularni faqat rad etish mumkin bo‘lib qolardi */
export async function bosqichQoy(azo: number, daraja: Daraja): Promise<{ arizalar: number[] } | null> {
  return (await drizzle()).transaction(async (tx) => {
    const m = await tx.execute(sql`UPDATE "memberships" SET "level" = ${daraja}::"enum_memberships_level", "level_at" = now(), "level_allow" = NULL, "level_allow_at" = NULL, "level_allow_by" = NULL, "updated_at" = now() WHERE "id" = ${azo} AND "cert_no" IS NOT NULL AND "level"::text IS DISTINCT FROM ${daraja} RETURNING "id"`)
    if (!m.rows.length) return null
    const q = await tx.execute(sql`UPDATE "level_requests" SET "status" = 'qabul', "open_key" = NULL, "updated_at" = now() WHERE "member_id" = ${azo} AND "status"::text IN ('yangi', 'tavsiya', 'anketa')
      AND array_position(${TARTIB()}, "level"::text) <= array_position(${TARTIB()}, ${daraja}::text) RETURNING "id"`)
    return { arizalar: q.rows.map((x) => Number(x.id)) }
  })
}
export const bosqichTabrigi = (x: { azo: number; daraja: Daraja }) => guvohnomaYubor(x.azo, `Tabriklaymiz! Kengash qarori bilan Sizga “${darajaNomi(x.daraja)}” a’zolik bosqichi berildi.`)

/**
 * Kengash arizani ma’qulladi. Anketa yig‘ish yoqilgan va a’zo uni hali to‘ldirmagan bo‘lsa, ariza “anketa” holatiga o‘tadi:
 * bosqich anketa topshirilishi bilan o‘zi beriladi (anketaKeldi).
 */
export async function bosqichMaqulla(id: number): Promise<{ holat: 'berildi' | 'anketa'; daraja: Daraja; keyin: () => Promise<unknown> } | null> {
  const d = await drizzle()
  if (await anketaYoqilgan()) {
    const q = (await d.execute(sql`SELECT q."member_id" AS azo, q."level"::text AS l, q."status"::text AS s FROM "level_requests" q, "memberships" m WHERE ${MUMKIN(id)}`)).rows[0] as { azo: number; l: string; s: string } | undefined
    if (!q || !isDaraja(q.l)) return null
    const daraja = q.l
    if (!anketaYetarli(await anketaOl(Number(q.azo)), daraja)) {
      const y = await d.execute(sql`UPDATE "level_requests" SET "status" = 'anketa', "updated_at" = now() WHERE "id" = ${id} AND "status"::text IN ('yangi', 'tavsiya') RETURNING "id"`)
      return y.rows.length || q.s === 'anketa' ? { holat: 'anketa', daraja, keyin: () => anketaSorov(Number(q.azo), daraja, q.s === 'anketa' ? SOROV_MATNI.eslatma : SOROV_MATNI.yangi(daraja)) } : null
    }
  }
  const x = await bosqichYoz(id)
  return x && { holat: 'berildi', daraja: x.daraja, keyin: () => bosqichTabrigi(x) }
}

/** A’zoning anketa kutayotgan arizasi: qaysi bosqich uchun to‘ldiradi */
export async function kutayotganBosqich(azo: number): Promise<{ id: number; daraja: Daraja } | null> {
  const r = (await (await drizzle()).execute(sql`SELECT "id", "level"::text AS l FROM "level_requests" WHERE "member_id" = ${azo} AND "status"::text = 'anketa' ORDER BY "id" DESC LIMIT 1`)).rows[0] as { id: number; l: string } | undefined
  return r && isDaraja(r.l) ? { id: Number(r.id), daraja: r.l } : null
}
/** Anketa topshirildi: ma’qullangan bosqich beriladi. `keyin` — guvohnomani yuborish (javobdan keyin bajariladi) */
export async function anketaKeldi(azo: number): Promise<{ daraja: Daraja; keyin: () => Promise<unknown> } | null> {
  const q = await kutayotganBosqich(azo)
  const x = q && anketaYetarli(await anketaOl(azo), q.daraja) ? await bosqichYoz(q.id) : null
  return x && { daraja: x.daraja, keyin: () => Promise.all([bosqichTabrigi(x), guruhdaBelgila([`bosqich:${q!.id}`, `bosqich:${q!.id}:javob`], `Anketa keldi, bosqich berildi: ${darajaNomi(x.daraja)}`)]) }
}
