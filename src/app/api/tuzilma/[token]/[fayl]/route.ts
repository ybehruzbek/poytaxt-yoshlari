import { navbatda, NavbatTola, navbatTola, pdfda } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { db } from '@/lib/tgchat/yozish'
import { tuzilmaPdf, tuzilmaWebp } from '@/lib/tuzilma/chizish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TUR: Record<string, string> = { 'guvohnoma.webp': 'image/webp', 'guvohnoma.pdf': 'application/pdf' }
const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Tuzilma guvohnomasi: kalitni faqat egasi va xodimlar biladi. Bekor bo‘lgani berilmaydi */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; fayl: string }> }) {
  const { token, fayl } = await ctx.params
  if (!Object.hasOwn(TUR, fayl) || !/^[\w-]{32}$/.test(token)) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  const pdf = fayl.endsWith('.pdf')
  try {
    if (navbatTola(250)) return xato(503)
    const o = (await (await db()).find({ collection: 'student-orgs', where: { certToken: { equals: token } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    if (!o?.certNo) return xato(404)
    if (o.status !== 'qabul') return xato(410)
    const chiz = () => navbatda(() => (pdf ? tuzilmaPdf : tuzilmaWebp)(o), 'karta')
    const b = await (pdf ? pdfda(chiz) : chiz())
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': TUR[fayl], 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Content-Disposition': `${pdf ? 'attachment' : 'inline'}; filename="guvohnoma-${o.certNo}.${fayl.split('.')[1]}"` } })
  } catch (e) {
    if (e instanceof NavbatTola) return xato(503)
    logError('tuzilma-guvohnoma', e)
    return xato(500)
  }
}
