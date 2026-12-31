import { isMavzu } from '@/lib/mavzu'
import { saralashOqi, suhbatlarSonlari, suhbatXodimi } from '@/lib/boshqaruv/suhbat'

export const dynamic = 'force-dynamic'

/** Suhbatlar ro‘yxati (boshqaruv paneli har necha soniyada yangilaydi) */
export async function GET(req: Request) {
  if (!(await suhbatXodimi())) return new Response(null, { status: 403 })
  const p = new URL(req.url).searchParams
  const m = p.get('mavzu')
  const o = { q: p.get('q') ?? '', tur: saralashOqi(p.get('tur')), mavzu: isMavzu(m) ? m : null }
  return Response.json(await suhbatlarSonlari(o), { headers: { 'Cache-Control': 'no-store' } })
}
