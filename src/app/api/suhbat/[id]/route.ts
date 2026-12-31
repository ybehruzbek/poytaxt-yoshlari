import { isId } from '@/lib/boshqaruv/guard'
import { suhbat, suhbatXodimi } from '@/lib/boshqaruv/suhbat'

export const dynamic = 'force-dynamic'

/** Bitta suhbat (manfiy raqam — Telegrami yo‘q odamning murojaati); ?oqildi — ekranda ochiq turgan suhbat o‘qilgan hisoblanadi */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await suhbatXodimi())) return new Response(null, { status: 403 })
  const id = Number((await ctx.params).id)
  const s = Number.isInteger(id) && isId(Math.abs(id)) ? await suhbat(id, new URL(req.url).searchParams.has('oqildi')) : null
  return s ? Response.json(s, { headers: { 'Cache-Control': 'no-store' } }) : new Response(null, { status: 404 })
}
