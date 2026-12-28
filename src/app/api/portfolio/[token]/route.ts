import path from 'node:path'

import sharp from 'sharp'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { ochiqMalumot } from '@/lib/kabinet/ochiq'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { db } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** QR sahifadagi surat: faqat egasi “Suratim”ni yoqqan bo‘lsa */
export async function GET(req: Request, ctx: { params: Promise<{ token: string }> }) {
  if (rateLimited(clientIp(req.headers), 'tekshiruv')) return xato(429)
  if (navbatTola()) return xato(503)
  try {
    const m = await ochiqMalumot((await ctx.params).token)
    const s = m?.suratId ? await (await db()).findByID({ collection: 'membership-photos', id: m.suratId, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!s?.filename) return xato(404)
    const b = await navbatda(() => sharp(path.join(SURATLAR, path.basename(s.filename!))).resize(240, 320, { fit: 'cover' }).webp({ quality: 84 }).toBuffer())
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('portfolio-surat', e)
    return xato(500)
  }
}
