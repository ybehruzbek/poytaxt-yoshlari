import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'

import { BIR_XIL, izFarqi } from './surat-farqi'

/**
 * Talabga mos bo‘lmagani uchun olib tashlangan suratlar qoidasi. Hisob Telegram hisobi bo‘yicha yuritiladi, chunki bir odamda bir nechta guvohnoma bo‘lishi mumkin.
 * 1) Olib tashlangan suratning o‘zi qayta qabul qilinmaydi: birinchi urinishda ogohlantiriladi, ikkinchisida yuklash yopiladi.
 * 2) Kengash suratni uchinchi marta olib tashlasa, yuklash yopiladi. Yopilganini faqat Kengash qayta ochadi (paneldagi guvohnoma bo‘limi).
 */
export const RAD_CHEGARASI = 3
export const OLIB_TASHLANDI = 'Guvohnomadagi surat olib tashlandi'
export const QAYTARILDI = 'Guvohnomadagi surat qaytarildi'
export const YOPIQ = 'Talabga mos bo‘lmagan surat takroran qo‘yilgani uchun surat yuklash imkoniyati cheklangan. Guvohnomangiz suratsiz amal qiladi. Savolingiz bo‘lsa, botda Kengashga yozing.'
export const OGOH = 'Bu surat talabga mos kelmagani uchun avval olib tashlangan. Talabga mos boshqa surat yuklang: shu suratni yana yuklasangiz, surat qo‘yish imkoniyati cheklanadi.'
/** Jurnaldagi izoh oxirida turadi: olib tashlangan surat shu raqam bilan topiladi */
export const avvalgiSurat = (id: number) => `Avvalgi surat № ${id}`

/** Rasmiy kiyim faqat yetakchi va koordinatorlarga majburiy: a’zo va volontyor shu sababli olingan suratini qaytarishi mumkin */
const FAQAT_KIYIM = '^Talabga mos emas: kiyim rasmiy emas( yoki suratda ko‘rinmaydi)?\\.? Avvalgi'

const och = (s: string) => s.split('.').map((x) => Buffer.from(x, 'base64'))

/** Shu odamning guvohnomalaridan olib tashlangan suratlar izi */
async function olinganlar(chat: number, rasmiy: boolean): Promise<Buffer[]> {
  const r = await (await drizzle()).execute(sql`SELECT p."iz" FROM "xodim_jurnali" j JOIN "membership_photos" p ON p."id" = substring(j."izoh" from '№ ([0-9]+)$')::int
    WHERE j."amal" = ${OLIB_TASHLANDI} AND p."iz" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "xodim_jurnali" y WHERE y."amal" = ${QAYTARILDI} AND y."tur" = j."tur" AND y."yozuv" = j."yozuv" AND y."id" > j."id" AND substring(y."izoh" from '№ ([0-9]+)$') = substring(j."izoh" from '№ ([0-9]+)$')) AND (${rasmiy} OR COALESCE(j."izoh", '') !~ ${FAQAT_KIYIM}) AND (
      (j."tur" = 'memberships' AND j."yozuv" IN (SELECT "id" FROM "memberships" WHERE "tg_chat_id" = ${chat})) OR
      (j."tur" = 'officers' AND j."yozuv" IN (SELECT "id" FROM "officers" WHERE "tg_chat_id" = ${chat})) OR
      (j."tur" = 'volunteers' AND j."yozuv" IN (SELECT "id" FROM "volunteers" WHERE "tg_chat_id" = ${chat})))`)
  return r.rows.flatMap((x) => och(String(x.iz)))
}

const TUR = { azo: 'memberships', volontyor: 'volunteers', rahbar: 'officers' } as const
/** Surat aynan shu guvohnomadan olib tashlanganmi */
export const shundanOlingan = async (tur: keyof typeof TUR, id: number, surat: number): Promise<boolean> =>
  Number.isSafeInteger(surat) && surat > 0 && surat < 2 ** 31 &&
  (await (await drizzle()).execute(sql`SELECT 1 FROM "xodim_jurnali" WHERE "tur" = ${TUR[tur]} AND "yozuv" = ${id} AND "amal" = ${OLIB_TASHLANDI} AND substring("izoh" from '№ ([0-9]+)$')::int = ${surat} LIMIT 1`)).rows.length > 0

export async function suratYopiqmi(chat: number): Promise<boolean> {
  return (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_chats" WHERE "id" = ${chat} AND "surat_yopiq"`)).rows.length > 0
}

/** Odam o‘zi yuklagan surat qabul qilinadimi: to‘siq bo‘lsa — sababi */
export async function cheklovXatosi(chat: number, iz: string, rasmiy = false): Promise<string | null> {
  if (await suratYopiqmi(chat)) return YOPIQ
  const y = och(iz)
  if (!(await olinganlar(chat, rasmiy)).some((a) => y.some((b) => izFarqi(a, b, BIR_XIL) <= BIR_XIL))) return null
  const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "surat_urin" = COALESCE("surat_urin", 0) + 1, "surat_yopiq" = COALESCE("surat_urin", 0) + 1 >= 2 WHERE "id" = ${chat} RETURNING "surat_yopiq" AS yopiq`)
  return r.rows[0]?.yopiq ? YOPIQ : OGOH
}

/** Kengash suratni olib tashladi: necha marta bo‘lgani va yuklash yopilgan-yopilmagani */
export async function radQayd(chat: number): Promise<{ soni: number; yopiq: boolean }> {
  const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "surat_rad" = COALESCE("surat_rad", 0) + 1, "surat_yopiq" = COALESCE("surat_yopiq", false) OR COALESCE("surat_rad", 0) + 1 >= ${RAD_CHEGARASI} WHERE "id" = ${chat} RETURNING "surat_rad" AS soni, "surat_yopiq" AS yopiq`)
  return { soni: Number(r.rows[0]?.soni ?? 1), yopiq: r.rows[0]?.yopiq === true }
}

/** Kengash cheklovni oladi: hisob boshidan boshlanadi */
export const cheklovOl = async (chat: number) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "surat_yopiq" = false, "surat_rad" = 0, "surat_urin" = 0 WHERE "id" = ${chat}`))

/** Shu surat boshqa odamning amaldagi guvohnomasida (a’zo, koordinator yoki volontyor) turibdimi. Telegrami ulanmagan a’zo uchun hammasi birovniki */
export const birovniki = async (suratlar: number[], chat: number | null) =>
  (
    await (await drizzle()).execute(sql`WITH s AS (SELECT json_array_elements_text(${JSON.stringify(suratlar)}::json)::int AS id)
    SELECT 1 FROM "memberships" WHERE ${chat}::int IS NOT NULL AND "photo_id" IN (SELECT id FROM s) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL
    UNION ALL SELECT 1 FROM "officers" WHERE ("photo_id" IN (SELECT id FROM s) OR "page_photo_id" IN (SELECT id FROM s)) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL
    UNION ALL SELECT 1 FROM "volunteers" WHERE "photo_id" IN (SELECT id FROM s) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL LIMIT 1`)
  ).rows.length > 0

/** Surat fayli faqat boshqa guvohnomada ishlatilmasa o‘chiriladi */
export async function suratOchir(payload: Payload, id: number): Promise<void> {
  const r = await (await drizzle()).execute(sql`SELECT 1 FROM "memberships" WHERE "photo_id" = ${id} UNION ALL SELECT 1 FROM "officers" WHERE "photo_id" = ${id} OR "page_photo_id" = ${id} UNION ALL SELECT 1 FROM "volunteers" WHERE "photo_id" = ${id} UNION ALL SELECT 1 FROM "leader_requests" WHERE "photo_id" = ${id} LIMIT 1`)
  if (!r.rows.length) await payload.delete({ collection: 'membership-photos', id, overrideAccess: true })
}

/** Olib tashlangan surat shuncha kun saqlanadi: xato bo‘lsa qaytariladi va qayta yuklangani tanib olinadi. Keyin fayli ham, izi ham o‘chiriladi */
export const SAQLASH_KUNI = 30
export async function eskiOlinganlarniOchir(): Promise<number> {
  const { getPayload } = await import('payload')
  const payload = await getPayload({ config: (await import('@payload-config')).default })
  const r = await (await drizzle()).execute(sql`SELECT p."id" FROM "membership_photos" p WHERE p."id" IN (SELECT substring("izoh" from '№ ([0-9]+)$')::int FROM "xodim_jurnali" WHERE "amal" = ${OLIB_TASHLANDI} AND "created_at" < now() - make_interval(days => ${SAQLASH_KUNI}))
    AND NOT EXISTS (SELECT 1 FROM "xodim_jurnali" y WHERE y."amal" = ${OLIB_TASHLANDI} AND y."created_at" >= now() - make_interval(days => ${SAQLASH_KUNI}) AND substring(y."izoh" from '№ ([0-9]+)$')::int = p."id") LIMIT 500`)
  for (const x of r.rows) await suratOchir(payload, Number(x.id)).catch((e) => logError('surat', e))
  return r.rows.length
}
export function olinganSuratTaymeri(): void {
  const ish = () => void eskiOlinganlarniOchir().catch((e) => logError('surat', e))
  setTimeout(() => (ish(), setInterval(ish, 24 * 3600_000)), 20 * 60_000)
}
