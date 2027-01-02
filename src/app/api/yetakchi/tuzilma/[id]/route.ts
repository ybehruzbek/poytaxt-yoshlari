import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { tuzilmaOl } from '@/lib/tuzilma/baza'
import { tuzilmaWebp } from '@/lib/tuzilma/chizish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Yetakchiga o‘z tashkilotidagi tuzilma guvohnomasining ko‘rinishi: rahbarning shaxsiy havolasi unga berilmaydi */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  try {
    const y = await sessiyaYetakchisi()
    const o = y && /^\d{1,9}$/.test(id) ? await tuzilmaOl(Number(id)) : null
    if (!y || !o || o.status !== 'qabul' || o.scope !== 'ott' || o.place !== y.place) return xato(404)
    if (navbatTola(250)) return xato(503)
    return new Response(new Uint8Array(await navbatda(() => tuzilmaWebp(o), 'karta')), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    logError('yetakchi-tuzilma', e)
    return xato(500)
  }
}
