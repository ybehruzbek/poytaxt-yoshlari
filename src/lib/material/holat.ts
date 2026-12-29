import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { getOtts } from '@/lib/cms/biz'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { botYoqilgan, tg } from '@/lib/tgchat/api'
import { db, drizzle } from '@/lib/tgchat/yozish'
import { yetakchiChati } from '@/lib/yetakchi/azolar'
import { kabinetTugmasi } from '@/lib/yetakchi/suhbat'
import type { OrgAppeal, OrgBlock, OrgMaterial, OrgRating } from '@/payload-types'

import { type Davr, DAVRLAR, davrOl, guruhi, hisobla, type Natija, oldingi, orinla, tanla, type Tashkilot, type Yozuv } from './reyting'
import { ishMuddati } from './tur'
import { materialYoqilgan } from './yoqilgan'

/* ---------- Reyting ma’lumoti ---------- */

export async function tashkilotlar(): Promise<Tashkilot[]> {
  const r = await (await drizzle()).execute(sql`SELECT l."otm", o."students" FROM "otts" o JOIN "otts_locales" l ON l."_parent_id" = o."id" AND l."_locale" = 'uz' WHERE l."otm" IS NOT NULL ORDER BY l."otm"`)
  return r.rows.map((x) => ({ place: String(x.otm), guruh: guruhi(x.students === null ? null : Number(x.students)) }))
}

/** Yuborilgan materiallar: sifat bahosi, qaytarishlar, ko‘rishlar va reaksiyalar bilan */
export async function yozuvlar(bosh: number, oxir: number): Promise<Yozuv[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."place", m."status"::text holat, m."quality", extract(epoch from m."first_sent_at") * 1000 t,
      (SELECT count(*) FROM "org_logs" g WHERE g."material_id" = m."id" AND g."act" = 'Qayta ishlashga yubordi') qaytarilgan,
      COALESCE((SELECT v."total" FROM "content_views" v WHERE v."key" = CASE WHEN m."news_id" IS NOT NULL THEN 'news:' || m."news_id" WHEN m."album_id" IS NOT NULL THEN 'albums:' || m."album_id" ELSE 'videos:' || m."video_doc_id" END), 0) korish,
      (SELECT count(*) FROM "news_ratings" x WHERE x."news_id" = m."news_id") + (SELECT count(*) FROM "news_reactions" y WHERE y."news_id" = m."news_id") faollik
    FROM "org_materials" m WHERE m."first_sent_at" >= ${new Date(bosh).toISOString()}::timestamptz AND m."first_sent_at" < ${new Date(oxir).toISOString()}::timestamptz AND m."status" <> 'qoralama'`)
  return r.rows.map((x) => ({ place: String(x.place), holat: String(x.holat), sifat: x.quality === null ? null : Number(x.quality), yuborildi: Number(x.t), qaytarilgan: Number(x.qaytarilgan), korish: Number(x.korish), faollik: Number(x.faollik) }))
}

export type DavrNatijasi = { l: Natija[]; yakun: OrgRating | null }
/** Yakunlangan davr — muhrlangan natija, qolgani — hozirgi hisob */
export async function reyting(d: Davr): Promise<DavrNatijasi> {
  const yakun = (await (await db()).find({ collection: 'org-ratings', where: { key: { equals: d.kalit } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
  if (yakun) return { l: yakun.results as unknown as Natija[], yakun }
  const [t, y] = await Promise.all([tashkilotlar(), yozuvlar(d.bosh, d.oxir)])
  // ro‘yxatdan nomi o‘zgargan yoki olib tashlangan OTT materiali ham yo‘qolib qolmaydi
  const bor = new Set(t.map((x) => x.place))
  for (const p of new Set(y.map((x) => x.place))) if (!bor.has(p)) t.push({ place: p, guruh: guruhi(null) })
  return { l: hisobla(d, t, y, Date.now()), yakun: null }
}

/** Davrni yakunlash: faqat tugagan davr va navbatda uning materiali qolmagan bo‘lsa */
export async function yakunla(d: Davr, by: string): Promise<string | null> {
  if (d.tur === 'hafta') return 'Haftalik natija dastlabki, u yakunlanmaydi.'
  if (Date.now() < d.oxir) return 'Davr hali tugamagan.'
  const y = await yozuvlar(d.bosh, d.oxir)
  const kut = y.filter((x) => ['navbatda', 'korilmoqda', 'rejada'].includes(x.holat)).length
  if (kut) return `Bu davrda yuborilgan ${kut} ta material hali ko‘rib chiqilmagan. Avval ularga javob bering.`
  const { l, yakun } = await reyting(d)
  if (yakun) return 'Bu davr allaqachon yakunlangan.'
  const r = await (await drizzle()).execute(sql`INSERT INTO "org_ratings" ("key", "results", "by", "closed_at", "updated_at", "created_at") VALUES (${d.kalit}, ${JSON.stringify(l)}::jsonb, ${by}, now(), now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "id"`)
  return r.rows.length ? null : 'Bu davr allaqachon yakunlangan.'
}

/* ---------- E’tirozlar ---------- */

export const ETIROZ_KUN = 5
/** E’tiroz yakunlangan kundan 5 ish kuni ichida beriladi */
export const etirozOxiri = (yakun: OrgRating) => ishMuddati(new Date(yakun.closedAt), ETIROZ_KUN * 9)
export const etirozim = async (davr: string, place: string): Promise<OrgAppeal | null> => (await (await db()).find({ collection: 'org-appeals', where: { key: { equals: `${davr}:${place}` } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null

/**
 * E’tirozga javob. Qabul qilinsa, tashkilot balli qayta hisoblanadi, lekin hech qachon pasaymaydi; boshqalarning balli o‘zgarmaydi.
 * E’tiroz holati va natija bitta tranzaksiyada yoziladi, davr qatori qulflanadi: ikki xodim birdan javob bersa ham biri ikkinchisinikini o‘chirmaydi.
 */
export async function etirozYop(id: number, d: Davr, place: string, ha: boolean, javob: string, by: string): Promise<{ eski: number | null; yangi: number | null } | null> {
  const [t, y] = ha ? await Promise.all([tashkilotlar(), yozuvlar(d.bosh, d.oxir)]) : [[], []]
  return (await drizzle()).transaction(async (tx) => {
    const band = await tx.execute(sql`UPDATE "org_appeals" SET "status" = ${ha ? 'qabul' : 'rad'}::"enum_org_appeals_status", "answer" = ${javob}, "answered_by" = ${by}, "updated_at" = now() WHERE "id" = ${id} AND "status" = 'yangi' RETURNING "id"`)
    if (!band.rows.length) return null
    if (!ha) return { eski: null, yangi: null }
    const r = await tx.execute(sql`SELECT "id", "results" FROM "org_ratings" WHERE "key" = ${d.kalit} FOR UPDATE`)
    const l = (r.rows[0]?.results ?? []) as Natija[]
    const eski = l.find((x) => x.place === place)
    if (!eski) return { eski: null, yangi: null }
    const x = hisobla(d, t, y, d.oxir).find((n) => n.place === place)
    if (!x || x.ball === null || x.ball <= (eski.ball ?? -1)) return { eski: eski.ball, yangi: eski.ball }
    const natija = orinla(l.map((n) => (n.place === place ? { ...x, guruh: eski.guruh } : n)))
    await tx.execute(sql`UPDATE "org_ratings" SET "results" = ${JSON.stringify(natija)}::jsonb, "updated_at" = now() WHERE "id" = ${Number(r.rows[0].id)}`)
    return { eski: eski.ball, yangi: x.ball }
  })
}

/* ---------- Qayta baholash ---------- */

/** Material hafta, oy, chorak yoki yil bo‘yicha 10 foizlik tanlovga tushganmi (panel ham shu tanlovni ko‘rsatadi) */
export async function tanlovda(m: OrgMaterial): Promise<boolean> {
  if (!m.firstSentAt) return false
  const t = Date.parse(m.firstSentAt)
  const d = await drizzle()
  for (const { v } of DAVRLAR) {
    const x = davrOl(v, t)
    const r = await d.execute(sql`SELECT "id" FROM "org_materials" WHERE "quality" IS NOT NULL AND "first_sent_at" >= ${new Date(x.bosh).toISOString()}::timestamptz AND "first_sent_at" < ${new Date(x.oxir).toISOString()}::timestamptz`)
    if (tanla(r.rows.map((q) => ({ id: Number(q.id) }))).some((q) => q.id === m.id)) return true
  }
  return false
}
/** Shart bazaning o‘zida tekshiriladi: birinchi baho o‘zgargan yoki boshqa xodim ulgurgan bo‘lsa, yozilmaydi */
export async function ikkinchiBaho(id: number, birinchi: number, n: number, u: { id: number; name: string }): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "org_materials" SET "quality2" = ${n}, "quality2_by" = ${u.name}, "updated_at" = now() WHERE "id" = ${id} AND "quality2" IS NULL AND "quality" = ${birinchi} AND "scored_by_id" <> ${u.id} RETURNING "id"`)
  return r.rows.length > 0
}

/* ---------- Bloklash ---------- */

export async function blok(place: string): Promise<OrgBlock | null> {
  return (await (await db()).find({ collection: 'org-blocks', where: { and: [{ place: { equals: place } }, { liftedAt: { exists: false } }, { until: { greater_than: new Date().toISOString() } }] }, sort: '-until', limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}
export async function bloklar(): Promise<Map<string, OrgBlock>> {
  const r = await (await db()).find({ collection: 'org-blocks', where: { and: [{ liftedAt: { exists: false } }, { until: { greater_than: new Date().toISOString() } }] }, sort: 'until', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  return new Map(r.docs.map((b) => [b.place, b]))
}

/** Matbuot xizmatining o‘z tezligi: yuborilgandan birinchi qarorgacha o‘rtacha soat va muddati o‘tganlari */
export async function tezlik(bosh: number, oxir: number): Promise<{ soat: number | null; kech: number; javob: number }> {
  const r = await (await drizzle()).execute(sql`WITH x AS (SELECT m."id", m."first_sent_at" yuborildi, (SELECT min(g."created_at") FROM "org_logs" g WHERE g."material_id" = m."id" AND g."side" = 'matbuot' AND g."act" IN ('Qayta ishlashga yubordi', 'Rad etdi', 'E’lon qildi', 'E’lon vaqtini belgiladi')) qaror, m."kind"::text tur
      FROM "org_materials" m WHERE m."first_sent_at" >= ${new Date(bosh).toISOString()}::timestamptz AND m."first_sent_at" < ${new Date(oxir).toISOString()}::timestamptz)
    SELECT "tur", extract(epoch from "yuborildi") * 1000 a, extract(epoch from "qaror") * 1000 b FROM x WHERE "qaror" IS NOT NULL`)
  if (!r.rows.length) return { soat: null, kech: 0, javob: 0 }
  const SOAT: Record<string, number> = { elon: 4, maqola: 27, video: 27 }
  const kech = r.rows.filter((x) => Number(x.b) > ishMuddati(new Date(Number(x.a)), SOAT[String(x.tur)] ?? 9).getTime()).length
  return { soat: Math.round((r.rows.reduce((s, x) => s + (Number(x.b) - Number(x.a)), 0) / r.rows.length / 3_600_000) * 10) / 10, kech, javob: r.rows.length }
}

/* ---------- Haftalik xabar ---------- */

/** Dushanba 9:00 dan keyin har bir yetakchiga o‘tgan hafta natijasi; ikki hafta material bo‘lmasa — eslatma */
export async function haftalikXabar(): Promise<void> {
  const t = new Date(Date.now() + 5 * 3_600_000)
  if (!botYoqilgan() || t.getUTCDay() !== 1 || t.getUTCHours() < 9 || !(await materialYoqilgan())) return
  const d = oldingi(davrOl('hafta', Date.now()))
  const sqlDb = await drizzle()
  const band = await sqlDb.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`reyting:${d.kalit}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  if (!band.rows.length) return
  const { l } = await reyting(d)
  const yaqin = new Set((await yozuvlar(oldingi(d).bosh, d.oxir)).map((x) => x.place))
  for (const { otm } of await getOtts('uz')) {
    try {
      const y = await amaldagiYetakchi(otm)
      const c = y && yetakchiChati(y) ? await (await db()).findByID({ collection: 'tg-chats', id: yetakchiChati(y)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
      const n = l.find((x) => x.place === otm)
      if (!c || c.blocked || !n) continue
      const text = yaqin.has(otm)
        ? `O‘tgan hafta natijasi\n${d.nom}\n\nYuborilgan: ${n.yuborilgan}\nE’lon qilingan: ${n.elon}\nKo‘rishlar: ${n.korish}${n.orin ? `\nGuruhdagi o‘rningiz (dastlabki): ${n.orin}` : ''}`
        : 'Tashkilotingizdan ikki haftadan beri material kelmagan. Bu hafta bitta yangilik yoki e’lon yuborsangiz, muntazamlik balingiz tiklanadi.'
      await tg('sendMessage', { chat_id: c.chatId, text, reply_markup: { inline_keyboard: [[kabinetTugmasi(yaqin.has(otm) ? 'Reytingni ko‘rish' : 'Material yozish', `${SITE}/uz/yetakchi/${yaqin.has(otm) ? 'reyting' : 'materiallar'}`)]] } })
      await new Promise((r) => setTimeout(r, 70))
    } catch (e) {
      logError('reyting-xabar', e)
    }
  }
}
