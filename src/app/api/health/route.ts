import { sql } from '@payloadcms/db-postgres'

import { drizzle } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Tashqi kuzatuv uchun: sayt va baza ishlayaptimi. Hech qanday ma’lumot chiqmaydi */
export async function GET() {
  const ok = await Promise.race([
    drizzle().then((d) => d.execute(sql`SELECT 1`)).then(() => true, () => false),
    new Promise<boolean>((r) => setTimeout(() => r(false), 5000)),
  ])
  return new Response(ok ? 'ok' : 'baza', { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } })
}
