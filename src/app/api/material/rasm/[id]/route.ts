import path from 'node:path'

import { getUser } from '@/lib/boshqaruv/auth'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { RASM_PAPKA } from '@/lib/material/oqim'
import { db } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** E’lon qilinmagan material rasmi: faqat shu tashkilot kabineti va matbuot xizmati */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return yoq(404)
  const r = await (await db()).findByID({ collection: 'org-photos', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!r?.filename) return yoq(404)
  const y = await sessiyaEgasi()
  if (y?.place !== r.place) {
    const u = await getUser()
    if (u?.role !== 'admin' && u?.role !== 'muharrir') return yoq(404)
  }
  try {
    const eni = new URL(req.url).searchParams.has('katta') ? 1400 : 360
    const b = await kichikSurat(path.join(RASM_PAPKA, path.basename(r.filename!)), { width: eni, withoutEnlargement: true }, 80)
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=3600', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    if (e instanceof SuratBand) return yoq(503)
    logError('material-rasm', e)
    return yoq(500)
  }
}
