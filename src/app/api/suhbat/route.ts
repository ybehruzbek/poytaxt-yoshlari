import { type Saralash, suhbatlar, suhbatXodimi } from '@/lib/boshqaruv/suhbat'

export const dynamic = 'force-dynamic'

/** Suhbatlar ro‘yxati (boshqaruv paneli har necha soniyada yangilaydi) */
export async function GET(req: Request) {
  if (!(await suhbatXodimi())) return new Response(null, { status: 403 })
  const p = new URL(req.url).searchParams
  const tur = p.get('tur')
  return Response.json(await suhbatlar({ q: p.get('q') ?? '', tur: (['yangi', 'yopilgan'].includes(tur ?? '') ? tur : 'ochiq') as Saralash }), { headers: { 'Cache-Control': 'no-store' } })
}
