import { getUser } from '@/lib/boshqaruv/auth'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, NavbatTola, navbatTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { tuzilmaOl } from '@/lib/tuzilma/baza'
import { tuzilmaWebp } from '@/lib/tuzilma/chizish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Guvohnoma berilishidan oldingi ko‘rinishi: xodim nima chiqishini ko‘rib qaror qiladi. Raqami o‘rnida nollar turadi, bazaga hech narsa yozilmaydi */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  if ((await getUser())?.role !== 'admin') return xato(403)
  const { id } = await ctx.params
  try {
    if (navbatTola(250)) return xato(503)
    const o = /^\d{1,9}$/.test(id) ? await tuzilmaOl(Number(id)) : null
    if (!o) return xato(404)
    const b = await navbatda(() => tuzilmaWebp({ ...o, certNo: o.certNo ?? `T-${bugunSana().slice(0, 4)}-0000`, certIssuedAt: o.certIssuedAt ?? new Date().toISOString() }), 'karta')
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    if (e instanceof NavbatTola) return xato(503)
    logError('tuzilma-namuna', e)
    return xato(500)
  }
}
