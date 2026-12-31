import { getUser } from '@/lib/boshqaruv/auth'
import { logError } from '@/lib/log-error'
import { bayramOl } from '@/lib/tabrik/baza'
import { kuzatuv } from '@/lib/tabrik/yubor'

export const dynamic = 'force-dynamic'

const SARLAVHA = { 'Cache-Control': 'private, no-store' }

/** Jonli kuzatuv: panel bir necha soniyada so‘rab turadi. Faqat administrator: ism va guvohnoma raqamlari bor */
export async function GET(_: Request, ctx: { params: Promise<{ bayram: string }> }) {
  if ((await getUser())?.role !== 'admin') return new Response(null, { status: 404, headers: SARLAVHA })
  const b = await bayramOl((await ctx.params).bayram)
  if (!b) return new Response(null, { status: 404, headers: SARLAVHA })
  try {
    return Response.json(await kuzatuv(b), { headers: SARLAVHA })
  } catch (e) {
    logError('tabrik-kuzatuv', e)
    return new Response(null, { status: 500, headers: SARLAVHA })
  }
}
