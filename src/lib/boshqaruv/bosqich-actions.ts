'use server'

import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { sql } from '@payloadcms/db-postgres'

import { DARAJALAR, darajaNomi } from '@/lib/guvohnoma/daraja'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

type R = { ok: boolean; message: string }
const refresh = () => {
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

/** Kengash qarori: bosqich beriladi va yangi guvohnoma a’zoga yuboriladi. Faqat administrator. */
export async function bosqichBer(id: number): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Bosqichni faqat administrator beradi.') }
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const tartib = sql.join(DARAJALAR.map((d) => sql`${d.v}`), sql`, `)
  try {
    // ariza va a’zolik bitta amalda yangilanadi: tugma ikki marta bosilsa ham guvohnoma bir marta ketadi
    const r = await (await drizzle()).execute(sql`WITH a AS (
        UPDATE "level_requests" q SET "status" = 'qabul', "open_key" = NULL, "updated_at" = now() FROM "memberships" m
        WHERE q."id" = ${id} AND q."status" IN ('yangi', 'tavsiya') AND m."id" = q."member_id" AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND m."status" <> 'rad'
          AND array_position(ARRAY[${tartib}]::text[], COALESCE(m."level"::text, ${DARAJALAR[0].v})) < array_position(ARRAY[${tartib}]::text[], q."level"::text)
        RETURNING q."member_id", q."level"::text AS l)
      UPDATE "memberships" m SET "level" = a.l::"enum_memberships_level", "updated_at" = now() FROM a WHERE m."id" = a."member_id" RETURNING m."id", a.l`)
    const x = r.rows[0] as { id: number; l: string } | undefined
    if (!x) return { ok: false, message: 'Ariza ko‘rib chiqilgan, guvohnoma bekor qilingan yoki a’zo allaqachon shu bosqichda.' }
    after(() => guvohnomaYubor(Number(x.id), `Tabriklaymiz! Kengash qarori bilan Sizga “${darajaNomi(x.l)}” a’zolik bosqichi berildi.`))
    await qayd('level-requests', id, `Bosqich berildi: ${darajaNomi(x.l)}`)
    after(() => guruhdaBelgila([`bosqich:${id}`, `bosqich:${id}:javob`], `Bosqich berildi: ${darajaNomi(x.l)}`))
    refresh()
    return { ok: true, message: `Bosqich berildi: ${darajaNomi(x.l)}. Guvohnoma a’zoga yuborilmoqda` }
  } catch (e) {
    logError('bosqich-ber', e)
    return { ok: false, message: 'Bosqichni berib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Ariza sababi bilan rad etiladi: sabab a’zoga yuboriladi */
export async function bosqichRad(id: number, sababIn: string): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Qarorni faqat administrator kiritadi.') }
  const sabab = str(sababIn, 500).trim()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (sabab.length < 5) return { ok: false, message: 'Rad etish sababini yozing, u a’zoga yuboriladi.' }
  const r = await (await drizzle()).execute(sql`UPDATE "level_requests" SET "status" = 'rad', "open_key" = NULL, "reason" = ${sabab}, "updated_at" = now() WHERE "id" = ${id} AND "status" IN ('yangi', 'tavsiya') RETURNING "member_id", "level"::text AS l`)
  const x = r.rows[0] as { member_id: number | null; l: string } | undefined
  if (!x) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  if (x.member_id) {
    const m = await (await getPayloadClient()).findByID({ collection: 'memberships', id: Number(x.member_id), depth: 0, overrideAccess: true, disableErrors: true })
    const suhbat = m?.tgChat
    if (m && typeof suhbat === 'number') after(() => xabarBer(suhbat, `“${darajaNomi(x.l)}” bosqichiga arizangiz rad etildi.\n\nSababi: ${sabab}\n\nKamchiliklarni bartaraf etib, qayta ariza berishingiz mumkin.`, [{ text: 'Qayta ariza berish', url: `${SITE}/uz/guvohnoma/${m.certToken}#bosqich` }]))
  }
  await qayd('level-requests', id, 'Ariza rad etildi', sabab)
  after(() => guruhdaBelgila([`bosqich:${id}`, `bosqich:${id}:javob`], 'Rad etildi'))
  refresh()
  return { ok: true, message: 'Ariza rad etildi, sababi a’zoga yuborildi' }
}
