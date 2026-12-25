import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Taklif sifatida faqat oddiy nom ko‘rsatiladi: havola, telefon raqami yoki begona belgi bo‘lsa, chiqmaydi */
const BELGI = /^(?!.*[\p{L}\d-]\.\p{L}{2})[\p{L}\d “”‘’.,()№-]{3,120}$/u
const oddiy = (x: string) => BELGI.test(x) && (x.match(/\d/g)?.length ?? 0) < 6

/** Shaklda nom yozilayotganda: Telegrami tasdiqlangan kamida uch kishi yozgan maktab va korxona nomlari (kim yozgani berilmaydi) */
export async function GET(req: Request) {
  const tur = new URL(req.url).searchParams.get('tur')
  if (tur !== 'oquvchi' && tur !== 'ishlaydi') return Response.json([], { status: 400 })
  try {
    const r = await (await drizzle()).execute(
      sql`SELECT "place" AS t FROM (SELECT "place", "tg_chat_id" AS c, "band"::text AS b, "status"::text AS s FROM "memberships" WHERE "cert_revoked_at" IS NULL UNION ALL SELECT "place", "tg_chat_id", "band"::text, "status"::text FROM "volunteers") x
        WHERE b = ${tur} AND s NOT IN ('rad', 'takror') GROUP BY "place" HAVING count(DISTINCT c) >= 3 ORDER BY count(*) DESC LIMIT 200`,
    )
    return Response.json(r.rows.map((x) => String(x.t)).filter((x) => oddiy(x)), { headers: { 'Cache-Control': 'public, max-age=600' } })
  } catch (e) {
    logError('joylar', e)
    return Response.json([])
  }
}
