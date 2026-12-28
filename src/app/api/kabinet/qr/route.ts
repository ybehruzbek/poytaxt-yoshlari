import sharp from 'sharp'

import { qrHavola } from '@/lib/guvohnoma/chizish'
import { pubHavola } from '@/lib/kabinet/ochiq'
import { kabinetChat } from '@/lib/kabinet/sessiya'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Egasining QR sahifasi kodi (PNG) */
export async function GET(req: Request) {
  const c = await kabinetChat()
  if (!c?.pubToken) return new Response(null, { status: 404, headers: { 'Cache-Control': 'no-store' } })
  const b = await sharp(qrHavola(pubHavola(c.pubToken), 800)).flatten({ background: '#fff' }).extend({ top: 80, bottom: 80, left: 80, right: 80, background: '#fff' }).png().toBuffer()
  return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'private, no-store', ...(new URL(req.url).searchParams.has('yuklash') ? { 'Content-Disposition': 'attachment; filename="qr-sahifam.png"' } : {}) } })
}
