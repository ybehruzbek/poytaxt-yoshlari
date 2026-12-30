import path from 'node:path'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { kabinetMalumot } from '@/lib/kabinet/malumot'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { db } from '@/lib/tgchat/yozish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Kabinet egasining o‘z surati */
export async function GET() {
  const c = await kabinetChat()
  if (!c) return xato(404)
  try {
    const { suratId } = await kabinetMalumot(c)
    const s = suratId ? await (await db()).findByID({ collection: 'membership-photos', id: suratId, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!s?.filename) return xato(404)
    const b = await kichikSurat(path.join(SURATLAR, path.basename(s.filename!)), { width: 240, height: 320, fit: 'cover' }, 84)
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    if (e instanceof SuratBand) return xato(503)
    logError('kabinet-surat', e)
    return xato(500)
  }
}
