import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, NavbatTola, navbatTola, pdfda } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { db } from '@/lib/tgchat/yozish'
import { egasiAmalda, kartaEgasi, tuzilmaOl } from '@/lib/tuzilma/baza'
import { kartaPdf, kartaWebp, tuzilmaPdf, tuzilmaWebp } from '@/lib/tuzilma/chizish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TUR: Record<string, string> = { 'guvohnoma.webp': 'image/webp', 'guvohnoma.pdf': 'application/pdf' }
const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Tuzilma, rahbar va a’zo guvohnomasi: kalitni faqat egasi va xodimlar biladi. Bekor bo‘lgani berilmaydi */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; fayl: string }> }) {
  const { token, fayl } = await ctx.params
  if (!Object.hasOwn(TUR, fayl) || !/^[\w-]{32}$/.test(token)) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  const pdf = fayl.endsWith('.pdf')
  try {
    if (navbatTola(250)) return xato(503)
    const p = await db()
    const bir = { where: { certToken: { equals: token } }, limit: 1, pagination: false, overrideAccess: true } as const
    const o = (await p.find({ collection: 'student-orgs', ...bir, depth: 1 })).docs[0]
    const m = o ? null : (await p.find({ collection: 'student-org-members', ...bir, depth: 0 })).docs[0]
    const org = o ?? (m ? await tuzilmaOl(typeof m.org === 'number' ? m.org : m.org.id) : null)
    const no = o?.certNo ?? m?.certNo
    if (!org || !no) return xato(404)
    if (org.status !== 'qabul' || (m && (m.status !== 'qabul' || (m.certValidUntil && m.certValidUntil < bugunSana()) || !(await egasiAmalda(m.chat))))) return xato(410)
    const chiz = () => navbatda(async () => (m ? (pdf ? kartaPdf : kartaWebp)(await kartaEgasi(m, org)) : (pdf ? tuzilmaPdf : tuzilmaWebp)(org)), 'karta')
    const b = await (pdf ? pdfda(chiz) : chiz())
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': TUR[fayl], 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex', 'Content-Disposition': `${pdf ? 'attachment' : 'inline'}; filename="guvohnoma-${no}.${fayl.split('.')[1]}"` } })
  } catch (e) {
    if (e instanceof NavbatTola) return xato(503)
    logError('tuzilma-guvohnoma', e)
    return xato(500)
  }
}
