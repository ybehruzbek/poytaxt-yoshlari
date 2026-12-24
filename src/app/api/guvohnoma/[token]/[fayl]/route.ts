import { FAYLLAR } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Rasm chizish xotira talab qiladi (server chegarasi 512 MB) — bir vaqtda ko‘pi bilan 2 tasi chiziladi */
let band = 0
const navbat: (() => void)[] = []
async function navbatda<T>(f: () => Promise<T>): Promise<T> {
  if (band >= 2) await new Promise<void>((r) => navbat.push(r))
  else band++
  try {
    return await f()
  } finally {
    const keyingi = navbat.shift()
    if (keyingi) keyingi()
    else band--
  }
}

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** A’zoning guvohnomasi: old.webp, orqa.webp, guvohnoma.pdf, stori.jpg. Kalitni faqat a’zo va xodimlar biladi. */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; fayl: string }> }) {
  const { token, fayl } = await ctx.params
  const f = Object.hasOwn(FAYLLAR, fayl) ? FAYLLAR[fayl] : null
  if (!f) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  if (navbat.length > 40) return xato(503)
  try {
    const m = await tokenBoyicha(token)
    if (!m) return xato(404)
    if (guvohnomaHolati(m, bugunSana()) === 'bekor') return xato(410)
    const b = await navbatda(() => f.chiz(m))
    const yuklash = new URL(req.url).searchParams.has('yuklash')
    const kengaytma = fayl.slice(fayl.lastIndexOf('.'))
    return new Response(new Uint8Array(b), {
      headers: {
        'Content-Type': f.tur,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
        'Content-Disposition': `${yuklash ? 'attachment' : 'inline'}; filename="${fayl.startsWith('stori') ? 'stori' : 'guvohnoma'}-${m.certNo}${kengaytma}"`,
      },
    })
  } catch (err) {
    logError('guvohnoma', err)
    return xato(500)
  }
}
