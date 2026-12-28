import { muassasalar } from '@/lib/muassasalar'

export const runtime = 'nodejs'

/** Ariza shakli uchun: tanlangan tumandagi ta’lim muassasalari */
export function GET(req: Request) {
  const p = new URL(req.url).searchParams
  return Response.json(muassasalar(p.get('hudud') ?? '', p.get('tuman') ?? ''), { headers: { 'Cache-Control': 'public, max-age=86400' } })
}
