import { chizilgan } from '@/lib/guvohnoma/chizilgan'
import { FAYLLAR } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { ruscha, tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { NavbatTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** A’zo, yetakchi yoki koordinator guvohnomasi: old.webp, orqa.webp, guvohnoma.pdf, guvohnoma-a4.pdf, stori.jpg. Kalitni faqat a’zo va xodimlar biladi. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; fayl: string }> }) {
  const { token, fayl } = await ctx.params
  const f = Object.hasOwn(FAYLLAR, fayl) ? FAYLLAR[fayl] : null
  if (!f) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  try {
    const h = await tokenBoyicha(token)
    if (!h?.m.certNo) return xato(404)
    const m = h.m
    if (guvohnomaHolati(m, bugunSana()) === 'bekor') return xato(410)
    const q = new URL(req.url).searchParams
    const ru = q.get('til') === 'ru'
    const b = await chizilgan(ru ? await ruscha(h) : h, fayl)
    const yuklash = q.has('yuklash')
    const kengaytma = fayl.slice(fayl.lastIndexOf('.'))
    return new Response(new Uint8Array(b), {
      headers: {
        'Content-Type': f.tur,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
        'Content-Disposition': `${yuklash ? 'attachment' : 'inline'}; filename="${fayl.startsWith('stori') ? 'stories' : 'guvohnoma'}-${m.certNo}${fayl.includes('-a4') ? '-A4' : ''}${ru ? '-RU' : ''}${kengaytma}"`,
      },
    })
  } catch (err) {
    if (err instanceof NavbatTola) return xato(503)
    logError('guvohnoma', err)
    return xato(500)
  }
}
