import { navbatda, navbatTola, pdfda } from '@/lib/guvohnoma/navbat'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { portfolioPdf } from '@/lib/kabinet/portfolio'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Kabinet egasining portfoliosi (PDF) */
export async function GET() {
  const c = await kabinetChat()
  if (!c) return xato(404)
  if (rateLimited(String(c.id), 'guvohnoma')) return xato(429)
  if (navbatTola()) return xato(503)
  try {
    const m = await kabinetMalumot(c)
    const b = await pdfda(() => navbatda(() => portfolioPdf(m), 'karta'))
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="portfolio.pdf"', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('portfolio', e)
    return xato(500)
  }
}
