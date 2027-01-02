import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

/**
 * Yetakchisi qolmagan OTT (guvohnomasi bekor qilingan, muddati tugagan yoki o‘zi ketgan): javobini kutayotgan arizalar Kengash
 * navbatiga qaytadi, aks holda ularni hech kim ko‘rmas edi. Koordinatorlik arizalari yangi yetakchi kelganda unga o‘tadi (pastda).
 */
export async function egasizlarniQaytar(): Promise<number> {
  const d = await drizzle()
  const egasiz = (t: 'officers' | 'level_requests' | 'leader_requests') => sql`NOT EXISTS (SELECT 1 FROM "officers" y WHERE y."post" = 'yetakchi' AND y."status" = 'qabul' AND y."place" = ${sql.identifier(t)}."place"
    AND y."cert_no" IS NOT NULL AND y."cert_revoked_at" IS NULL AND (y."cert_valid_until" IS NULL OR y."cert_valid_until" >= ${bugunSana()}))`
  const k = await d.execute(sql`UPDATE "officers" SET "status" = 'yangi', "updated_at" = now() WHERE "status" = 'tavsiya' AND "cert_no" IS NULL AND "post" IN ('fakultet', 'yonalish', 'fakyonalish') AND ${egasiz('officers')} RETURNING "id"`)
  const b = await d.execute(sql`UPDATE "level_requests" SET "status" = 'yangi', "updated_at" = now() WHERE "status" = 'tavsiya' AND ${egasiz('level_requests')} RETURNING "id"`)
  // tuzilma arizasini Kengash yetakchi o‘rniga tekshirmaydi: u yetakchi ro‘yxatdan o‘tishini kutadi (tuzilma/baza.ts, keyingiBosqich)
  await d.execute(sql`UPDATE "student_orgs" SET "status" = 'yetakchida', "updated_at" = now() WHERE "status" = 'kengashda' AND "scope" = 'ott' AND COALESCE("place", '') <> '' AND "leader_at" IS NULL`)
  const s = await d.execute(sql`UPDATE "leader_requests" SET "status" = 'kutmoqda', "updated_at" = now() WHERE "status" = 'yetakchida' AND "egasi" AND ${egasiz('leader_requests')} RETURNING "id"`)
  return k.rows.length + b.rows.length + s.rows.length
}

/**
 * Yetakchi guvohnoma olguncha berilgan koordinatorlik arizalari Kengashda turadi. OTTda amaldagi yetakchi paydo bo‘lishi bilan
 * ular uning kabinetiga o‘tadi. Yetakchi javob bergan va Kengash qaror qilgan arizalarga tegilmaydi. Yetakchi
 * tasdiqlamagan arizaga guvohnoma berilmaydi (lavozim.ts, tasdiqTosigi). Bitta amal: ikki marta chaqirilsa ham ariza va xabar takrorlanmaydi.
 */
export async function arizalarniOtkaz(): Promise<number> {
  await egasizlarniQaytar()
  const r = await (await drizzle()).execute(sql`UPDATE "officers" o SET "status" = 'tavsiya', "updated_at" = now()
    FROM (SELECT DISTINCT ON ("place") "place", "tg_chat_id" FROM "officers"
      WHERE "post" = 'yetakchi' AND "status" = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})
      ORDER BY "place", "cert_issued_at" DESC, "id" DESC) y
    WHERE o."place" = y."place" AND o."status" = 'yangi' AND o."leader_review" IS NULL AND o."cert_no" IS NULL AND o."post" IN ('fakultet', 'yonalish', 'fakyonalish')
    RETURNING y."tg_chat_id" AS chat`)
  const son = new Map<number, number>()
  for (const x of r.rows) if (x.chat) son.set(Number(x.chat), (son.get(Number(x.chat)) ?? 0) + 1)
  for (const [chat, n] of son) await xabarBer(chat, `Siz guvohnoma olguningizcha yuborilgan ${n} ta koordinatorlik arizasi kabinetingizga o‘tkazildi. Har birini tasdiqlang yoki rad eting, yakuniy qarorni Kengash qabul qiladi.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi`)
  return r.rows.length
}

/** Yangi yetakchi kabinet ochganda: uni kutib turgan tuzilma arizalari haqida bir marta aytiladi */
export async function tuzilmalarKutmoqda(place: string, chat: number): Promise<void> {
  const r = (await (await drizzle()).execute(sql`SELECT (SELECT count(*) FROM "student_orgs" WHERE "place" = ${place} AND "scope" = 'ott' AND "status" = 'yetakchida') AS ariza,
    (SELECT count(DISTINCT "name") FROM "student_org_invites" WHERE "place" = ${place} AND "javob" IS NULL AND "yetakchi_javob" IS NULL) AS xatlov`)).rows[0]
  const [ariza, xatlov] = [Number(r?.ariza ?? 0), Number(r?.xatlov ?? 0)]
  if (!ariza && !xatlov) return
  await xabarBer(chat, `Tashkilotingizdagi talabalar tuzilmalari Sizni kutmoqda.${ariza ? `\n\nTasdig‘ingizni kutayotgan arizalar: ${ariza} ta. Tuzilma haqiqatan borligini va ma’lumotlari haqqoniyligini tekshirib, tasdiqlang. Guvohnoma Sizning tasdig‘ingizdan keyin beriladi.` : ''}${xatlov ? `\n\nXatlovdagi tuzilmalar: ${xatlov} ta. Har biri bor-yo‘qligini belgilang.` : ''}\n\nKo‘rish: ${SITE}/uz/yetakchi/tuzilmalar`)
}
