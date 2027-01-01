import { navbatda, NavbatTola, navbatTola, pdfda } from '@/lib/guvohnoma/navbat'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { portfolioPdf } from '@/lib/kabinet/portfolio'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

const yigilmoqda = new Map<number, ReturnType<typeof portfolioPdf>>()

/** Kabinet egasining portfoliosi (PDF) */
export async function GET() {
  const c = await kabinetChat()
  if (!c) return xato(404)
  if (rateLimited(String(c.id), 'portfolio')) return xato(429)
  if (navbatTola()) return xato(503)
  try {
    // tugma bir necha marta bosilsa, bitta fayl yig‘iladi
    let p = yigilmoqda.get(c.id)
    if (!p) {
      p = kabinetMalumot(c).then((m) => pdfda(() => navbatda(() => portfolioPdf(m), 'karta'))).finally(() => yigilmoqda.delete(c.id))
      yigilmoqda.set(c.id, p)
    }
    const b = await p
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'attachment; filename="portfolio.pdf"', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    if (e instanceof NavbatTola) return xato(503)
    logError('portfolio', e)
    return xato(500)
  }
}
