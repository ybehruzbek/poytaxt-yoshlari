import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { kabinetBer } from '@/lib/guvohnoma/kabinet'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'

import { guvohnomaYubor, yuborilmoqda } from './guvohnoma'
import { drizzle } from './yozish'

/**
 * Guvohnomalar navbati xotirada turadi: sayt yangilansa yoki aloqa uzilsa, kimdir guvohnomasiz yoki PDF’siz qolishi mumkin.
 * Shuning uchun har 5 daqiqada oxirgi uch kunda guvohnoma olganlar tekshiriladi va yetib bormagan fayllar yuboriladi.
 * Yangi nusxa ishga tushganda eskisi hali yuborayotgan bo‘ladi, shu sababli birinchi tekshiruv 3 daqiqadan keyin.
 * Yetakchi va koordinatorlar ham tekshiriladi. Bormagani uchun keyingi urinish har safar uzoqroqqa suriladi (5, 10, 20 daqiqa…, 6 soatgacha):
 * Telegram uzoq ishlamay tursa ham hech kim guvohnomasiz qolmaydi, bittasining xatosi esa boshqalarni to‘xtatmaydi.
 */
const BIR_SAFAR = 200
type Tur = 'azo' | 'rahbar'
const urinish = new Map<string, { n: number; keyin: number }>()
const kechiktirilgan = (tur: Tur) => JSON.stringify([...urinish].flatMap(([k, x]) => (k.startsWith(`${tur}:`) && x.keyin > Date.now() ? [Number(k.split(':')[1])] : [])))

export async function yetkazilmaganlar(): Promise<{ id: number; bor: string[] }[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."id", f.bor FROM "memberships" m JOIN "tg_chats" c ON c."id" = m."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || m."cert_no" || '.jpg', 'guvohnoma-' || m."cert_no" || '.pdf', 'guvohnoma-' || m."cert_no" || '-A4.pdf', 'stories-' || m."cert_no" || '.jpg')) f
    WHERE m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})
      AND m."created_at" > now() - interval '3 days' AND m."created_at" < now() - interval '3 minutes' AND cardinality(f.bor) < 4
      AND m."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('azo')}::json)::int)
    ORDER BY m."id" LIMIT ${BIR_SAFAR}`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [] }))
}

/** Tasdiqlangan, lekin guvohnomasi yetib bormagan yetakchi va koordinatorlar: tasdiqlashdan keyin server qayta ishga tushgan bo‘lishi mumkin */
export async function yetkazilmaganRahbarlar(): Promise<{ id: number; bor: string[]; kabinetsiz: boolean; ism: string }[]> {
  const r = await (await drizzle()).execute(sql`SELECT o."id", o."post"::text AS post, o."post" = 'yetakchi' AND o."kabinet_at" IS NULL AS kabinetsiz, f.bor FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || o."cert_no" || '.jpg', 'guvohnoma-' || o."cert_no" || '.pdf', 'guvohnoma-' || o."cert_no" || '-A4.pdf', 'stories-' || o."cert_no" || '.jpg')) f
    WHERE o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND (o."cert_valid_until" IS NULL OR o."cert_valid_until" >= ${bugunSana()})
      AND o."cert_issued_at" >= ${bugunSana(new Date(Date.now() - 3 * 86_400_000))} AND o."updated_at" < now() - interval '3 minutes' AND cardinality(f.bor) < 4
      AND o."id" NOT IN (SELECT json_array_elements_text(${kechiktirilgan('rahbar')}::json)::int)
    ORDER BY o."id" LIMIT 50`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [], kabinetsiz: x.kabinetsiz === true, ism: lavozim(String(x.post)).bosh }))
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
    const l = (await yetkazilmaganlar()).filter((x) => !yuborilmoqda('azo', x.id))
    await Promise.all(l.map(async ({ id, bor }) => {
      if (await urin('azo', id, () => guvohnomaYubor(id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', !bor.length, bor))) n++
    }))
    const y = (await yetkazilmaganRahbarlar()).filter((x) => !yuborilmoqda('rahbar', x.id))
    for (const x of y) {
      if (await urin('rahbar', x.id, () => guvohnomaYubor(x.id, `Arizangiz tasdiqlandi. ${x.ism} tayyor.`, 'rahbar', false, x.bor))) n++
      if (x.kabinetsiz) await kabinetBer(x.id).catch((e) => logError('kabinet-parol', e))
    }
    if (l.length || y.length) console.log(`[yetkazish] yetib bormagan guvohnomalar: ${l.length + y.length}, yuborildi: ${n}`)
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
