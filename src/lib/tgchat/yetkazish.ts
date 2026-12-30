import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'

import { guvohnomaYubor, yuborilmoqda } from './guvohnoma'
import { drizzle } from './yozish'

/**
 * Guvohnomalar navbati xotirada turadi: sayt yangilansa yoki aloqa uzilsa, kimdir guvohnomasiz yoki PDF’siz qolishi mumkin.
 * Shuning uchun har 5 daqiqada oxirgi uch kunda guvohnoma olganlar tekshiriladi va yetib bormagan fayllar yuboriladi.
 * Yangi nusxa ishga tushganda eskisi hali yuborayotgan bo‘ladi, shu sababli birinchi tekshiruv 3 daqiqadan keyin.
 */
const BIR_SAFAR = 200
const urinish = new Map<number, number>()

export async function yetkazilmaganlar(): Promise<{ id: number; bor: string[] }[]> {
  const r = await (await drizzle()).execute(sql`SELECT m."id", f.bor FROM "memberships" m JOIN "tg_chats" c ON c."id" = m."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    CROSS JOIN LATERAL (SELECT COALESCE(array_agg(t."file_name"), '{}') bor FROM "tg_messages" t WHERE t."chat_id" = c."id" AND t."dir" = 'out'
      AND t."file_name" IN ('guvohnoma-' || m."cert_no" || '.jpg', 'guvohnoma-' || m."cert_no" || '.pdf', 'guvohnoma-' || m."cert_no" || '-A4.pdf', 'stories-' || m."cert_no" || '.jpg')) f
    WHERE m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})
      AND m."created_at" > now() - interval '3 days' AND m."created_at" < now() - interval '3 minutes' AND cardinality(f.bor) < 4
    ORDER BY m."id" LIMIT ${BIR_SAFAR}`)
  return r.rows.map((x) => ({ id: Number(x.id), bor: (x.bor as string[]) ?? [] }))
}

let ishlayapti = false
export async function yetkaz(): Promise<number> {
  if (ishlayapti) return 0
  ishlayapti = true
  try {
    let n = 0
    const l = (await yetkazilmaganlar()).filter((x) => !yuborilmoqda('azo', x.id) && (urinish.get(x.id) ?? 0) < 3)
    await Promise.all(l.map(async ({ id, bor }) => {
      urinish.set(id, (urinish.get(id) ?? 0) + 1)
      if (await guvohnomaYubor(id, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', !bor.length, bor)) n++
    }))
    if (l.length) console.log(`[yetkazish] yetib bormagan guvohnomalar: ${l.length}, yuborildi: ${n}`)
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
