import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { kabinetBer } from '@/lib/guvohnoma/kabinet'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { tuzilmaYubor } from '@/lib/tuzilma/baza'

import { guvohnomaYubor, yuborilmoqda } from './guvohnoma'
import { drizzle } from './yozish'

/**
 * Guvohnomalar navbati xotirada turadi: sayt yangilansa yoki aloqa uzilsa, kimdir guvohnomasiz yoki stori rasmisiz qolishi mumkin.
 * Shuning uchun har 5 daqiqada oxirgi uch kunda guvohnoma olganlar tekshiriladi va yetib bormagan fayllar yuboriladi.
 * Yangi nusxa ishga tushganda eskisi hali yuborayotgan bo‘ladi, shu sababli birinchi tekshiruv 3 daqiqadan keyin.
 * Yetakchi va koordinatorlar ham tekshiriladi. Bormagani uchun keyingi urinish har safar uzoqroqqa suriladi (5, 10, 20 daqiqa…, 6 soatgacha):
 * Telegram uzoq ishlamay tursa ham hech kim guvohnomasiz qolmaydi, bittasining xatosi esa boshqalarni to‘xtatmaydi.
 */
const BIR_SAFAR = 200
type Tur = 'azo' | 'rahbar' | 'volontyor' | 'tuzilma'
const uchKun = () => bugunSana(new Date(Date.now() - 3 * 86_400_000))
const urinish = new Map<string, { n: number; keyin: number }>()
const kechiktirilgan = (tur: Tur) => JSON.stringify([...urinish].flatMap(([k, x]) => (k.startsWith(`${tur}:`) && x.keyin > Date.now() ? [Number(k.split(':')[1])] : [])))

export async function yetkazilmaganlar(): Promise<{ id: number; bor: string[] }[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."id", f.bor FROM "memberships" m JOIN "tg_chats" c ON c."id" = m."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(DISTINCT t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || m."cert_no" || '.jpg', 'stories-' || m."cert_no" || '.jpg')) f
    WHERE m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})
      AND (m."created_at" > now() - interval '3 days' OR m."cert_issued_at" >= ${uchKun()}) AND m."updated_at" < now() - interval '3 minutes' AND cardinality(f.bor) < 2
      AND m."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('azo')}::json)::int)
    ORDER BY m."id" LIMIT ${BIR_SAFAR}`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [] }))
}

/** Tasdiqlangan, lekin guvohnomasi yetib bormagan yetakchi va koordinatorlar: tasdiqlashdan keyin server qayta ishga tushgan bo‘lishi mumkin */
export async function yetkazilmaganRahbarlar(): Promise<{ id: number; bor: string[]; kabinetsiz: boolean; ism: string }[]> {
  const r = await (await drizzle()).execute(sql`SELECT o."id", o."post"::text AS post, o."post" = 'yetakchi' AND o."kabinet_at" IS NULL AS kabinetsiz, f.bor FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(DISTINCT t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || o."cert_no" || '.jpg', 'stories-' || o."cert_no" || '.jpg')) f
    WHERE o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND (o."cert_valid_until" IS NULL OR o."cert_valid_until" >= ${bugunSana()})
      AND o."cert_issued_at" >= ${uchKun()} AND o."updated_at" < now() - interval '3 minutes' AND (cardinality(f.bor) < 2 OR (o."post" = 'yetakchi' AND o."kabinet_at" IS NULL))
      AND o."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('rahbar')}::json)::int)
    ORDER BY o."id" LIMIT 50`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [], kabinetsiz: x.kabinetsiz === true, ism: lavozim(String(x.post)).bosh }))
}
/** Volontyor guvohnomasi: qabul qilingan, lekin fayllari yetib bormagan */
export async function yetkazilmaganVolontyorlar(): Promise<{ id: number; bor: string[] }[]> {
  const r = await (await drizzle()).execute(sql`SELECT v."id", f.bor FROM "volunteers" v JOIN "tg_chats" c ON c."id" = v."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(DISTINCT t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || v."cert_no" || '.jpg', 'stories-' || v."cert_no" || '.jpg')) f
    WHERE v."status" = 'qabul' AND v."cert_no" IS NOT NULL AND v."cert_revoked_at" IS NULL AND v."cert_issued_at" >= ${uchKun()} AND v."updated_at" < now() - interval '3 minutes' AND cardinality(f.bor) < 2
      AND v."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('volontyor')}::json)::int)
    ORDER BY v."id" LIMIT 50`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [] }))
}
/** Talabalar tuzilmasi guvohnomasi rahbariga yetib bormagan */
export async function yetkazilmaganTuzilmalar(): Promise<number[]> {
  const r = await (await drizzle()).execute(sql`SELECT s."id" FROM "student_orgs" s JOIN "tg_chats" c ON c."id" = s."head_id" AND NOT COALESCE(c."blocked", false)
    WHERE s."status" = 'qabul' AND s."cert_no" IS NOT NULL AND s."cert_issued_at" > now() - interval '3 days' AND s."updated_at" < now() - interval '3 minutes'
      AND NOT EXISTS (SELECT 1 FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out' AND t."file_name" = 'guvohnoma-' || s."cert_no" || '.jpg')
      AND s."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('tuzilma')}::json)::int)
    ORDER BY s."id" LIMIT 50`)
  return r.rows.map((x) => Number(x.id))
}

/**
 * Tasdiqlash ikki qadam: avval holat band qilinadi, keyin raqam yoziladi. Server aynan shu orada to‘xtasa, ariza “qabul” bo‘lib raqamsiz qolardi:
 * uni na tasdiqlab, na rad etib bo‘lardi. Bunday ariza navbatga qaytadi va qaytadan tasdiqlanadi.
 */
export async function yarimQolganlar(): Promise<number> {
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'yangi', "updated_at" = now() WHERE "status" = 'qabul' AND "cert_no" IS NULL AND "updated_at" < now() - interval '10 minutes' RETURNING "id"`)
  if (r.rows.length) console.warn(`[yetkazish] raqamsiz qolgan tasdiqlar navbatga qaytdi: ${r.rows.map((x) => x.id).join(', ')}`)
  return r.rows.length
}
/** Urinish hisobga olinadi va natijasi qaytadi */
async function urin(tur: Tur, id: number, f: () => Promise<boolean>): Promise<boolean> {
  const k = `${tur}:${id}`
  const n = (urinish.get(k)?.n ?? 0) + 1
  urinish.set(k, { n, keyin: Date.now() + Math.min(2 ** n * 150_000, 6 * 3600_000) })
  return f()
}

let ishlayapti = false
export async function yetkaz(): Promise<number> {
  if (ishlayapti) return 0
  ishlayapti = true
  try {
    let n = 0
    await yarimQolganlar()
    const l = (await yetkazilmaganlar()).filter((x) => !yuborilmoqda('azo', x.id))
    await Promise.all(l.map(async ({ id, bor }) => {
      if (await urin('azo', id, () => guvohnomaYubor(id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', !bor.length, bor))) n++
    }))
    const y = (await yetkazilmaganRahbarlar()).filter((x) => !yuborilmoqda('rahbar', x.id))
    for (const x of y) {
      if (x.bor.length < 2 && (await urin('rahbar', x.id, () => guvohnomaYubor(x.id, `Arizangiz tasdiqlandi. ${x.ism} tayyor.`, 'rahbar', false, x.bor)))) n++
      if (x.kabinetsiz) await kabinetBer(x.id).catch((e) => logError('kabinet-parol', e))
    }
    const v = (await yetkazilmaganVolontyorlar()).filter((x) => !yuborilmoqda('volontyor', x.id))
    for (const x of v) if (await urin('volontyor', x.id, () => guvohnomaYubor(x.id, 'Tabriklaymiz! Sizga volontyor guvohnomasi berildi.', 'volontyor', false, x.bor))) n++
    const t = await yetkazilmaganTuzilmalar()
    for (const id of t) if (await urin('tuzilma', id, () => tuzilmaYubor(id))) n++
    const jami = l.length + y.length + v.length + t.length
    if (jami) console.log(`[yetkazish] yetib bormagan guvohnomalar: ${jami}, yuborildi: ${n}`)
    return n
  } finally {
    ishlayapti = false
  }
}

export function yetkazishTaymeri(): void {
  const ish = () => void yetkaz().catch((e) => logError('yetkazish', e))
  const kut = Number(process.env.YETKAZISH_KUT_MS) || 3 * 60_000
  setTimeout(() => (ish(), setInterval(ish, 5 * 60_000)), kut)
}
