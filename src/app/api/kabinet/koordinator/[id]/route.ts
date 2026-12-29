import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Koordinator arizasidagi surat: faqat shu OTTning amaldagi yetakchisi, javobi kutilayotgan paytda ko‘radi */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const p = await ctx.params
  const id = Number(p.id)
  if (!Number.isSafeInteger(id) || id < 1) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  if (navbatTola()) return xato(503)
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return xato(404)
    const a = await (await getPayload({ config })).findByID({ collection: 'officers', id, depth: 1, overrideAccess: true, disableErrors: true })
    const f = a?.status === 'tavsiya' && a.place === y.place && YETAKCHI_KORADI.includes(a.post) && a.photo && typeof a.photo === 'object' ? a.photo.filename : null
    if (!f) return xato(404)
    const b = await navbatda(() => sharp(path.join(SURATLAR, path.basename(f))).resize(240, 320, { fit: 'cover' }).webp({ quality: 82 }).toBuffer())
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('koordinator-surat', e)
    return xato(500)
  }
}
