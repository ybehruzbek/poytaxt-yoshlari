import path from 'node:path'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { logError } from '@/lib/log-error'
import { idsi, shaxsOl, tuzilmaOl } from '@/lib/tuzilma/baza'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Tuzilma rahbarining surati: faqat o‘zi saytda ko‘rinishiga rozi bo‘lsa va guvohnomasi amalda bo‘lsa. Rozilik olinsa, darhol yopiladi */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  try {
    const o = /^\d{1,9}$/.test(id) ? await tuzilmaOl(Number(id)) : null
    if (!o || o.status !== 'qabul' || !o.headPublic || !idsi(o.head)) return xato(404)
    const s = await shaxsOl(idsi(o.head)!)
    if (!s?.surat) return xato(404)
    const b = await kichikSurat(path.join(SURATLAR, path.basename(s.surat)), { width: 300, height: 400, fit: 'cover' }, 84)
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=300' } })
  } catch (e) {
    if (e instanceof SuratBand) return xato(503)
    logError('tuzilma-rahbar', e)
    return xato(500)
  }
}
