import { saralashOqi, suhbatlar, suhbatSonlari, suhbatXodimi } from '@/lib/boshqaruv/suhbat'

export const dynamic = 'force-dynamic'

/** Suhbatlar ro‘yxati (boshqaruv paneli har necha soniyada yangilaydi) */
export async function GET(req: Request) {
  if (!(await suhbatXodimi())) return new Response(null, { status: 403 })
  const p = new URL(req.url).searchParams
  const [royxat, son] = await Promise.all([suhbatlar({ q: p.get('q') ?? '', tur: saralashOqi(p.get('tur')) }), suhbatSonlari()])
  return Response.json({ royxat, son }, { headers: { 'Cache-Control': 'no-store' } })
}
