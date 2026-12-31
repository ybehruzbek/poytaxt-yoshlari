'use server'

import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { sql } from '@payloadcms/db-postgres'

import { bosqichMaqulla } from '@/lib/guvohnoma/bosqich-ber'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser, telegramSessiya } from './auth'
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
  try {
    const r = await bosqichMaqulla(id)
    if (!r) return { ok: false, message: 'Ariza ko‘rib chiqilgan, guvohnoma bekor qilingan yoki a’zo allaqachon shu bosqichda.' }
    after(r.keyin)
    const nom = darajaNomi(r.daraja)
    await qayd('level-requests', id, r.holat === 'berildi' ? `Bosqich berildi: ${nom}` : `Ma’qullandi, anketa so‘raldi: ${nom}`)
    after(() => guruhdaBelgila([`bosqich:${id}`, `bosqich:${id}:javob`], r.holat === 'berildi' ? `Bosqich berildi: ${nom}` : 'Ma’qullandi, anketa kutilmoqda'))
    refresh()
    return { ok: true, message: r.holat === 'berildi' ? `Bosqich berildi: ${nom}. Guvohnoma a’zoga yuborilmoqda` : `Ariza ma’qullandi. A’zoga anketa yuborildi, to‘ldirilgach “${nom}” bosqichi o‘zi beriladi` }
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
  const r = await (await drizzle()).execute(sql`UPDATE "level_requests" SET "status" = 'rad', "open_key" = NULL, "reason" = ${sabab}, "updated_at" = now() WHERE "id" = ${id} AND "status"::text IN ('yangi', 'tavsiya', 'anketa') RETURNING "member_id", "level"::text AS l`)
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

const BIRDAN_MAX = 200
/**
 * Yetakchi tavsiya bermagan arizalarni birdan rad etish. Sabab — administrator ro‘yxatda ko‘rgan matn. Har biri bosqichRad dan o‘tadi:
 * tarix, xabar va tekshiruv bittalab rad etilgandagi bilan bir xil. Shu orada tavsiya olgan yoki ko‘rib chiqilgani o‘tkazib yuboriladi.
 */
export async function bosqichRadBirdan(l: { id: number; sabab: string }[]): Promise<R> {
  if ((await getUser())?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Qarorni faqat administrator kiritadi.') }
  if (await telegramSessiya()) return { ok: false, message: 'Birdan rad etish uchun panelga brauzerda parol bilan kiring.' }
  if (!Array.isArray(l) || !l.length || l.length > BIRDAN_MAX || l.some((x) => !isId(x?.id) || typeof x.sabab !== 'string')) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const mos = new Set((await (await drizzle()).execute(sql`SELECT "id" FROM "level_requests" WHERE "status" = 'yangi' AND "leader_review" = 'yoq' AND "id" IN (SELECT json_array_elements_text(${JSON.stringify(l.map((x) => x.id))}::json)::int)`)).rows.map((x) => Number(x.id)))
  let n = 0
  for (const x of l) if (mos.delete(x.id) && (await bosqichRad(x.id, x.sabab)).ok) n++
  return n === l.length ? { ok: true, message: `${n} ta ariza rad etildi, sababi har biriga yuborilmoqda.` } : { ok: false, message: `${l.length} tadan ${n} tasi rad etildi. Qolganlari shu orada o‘zgargan, ularni alohida oching.` }
}
