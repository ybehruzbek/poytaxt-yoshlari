import 'server-only'

import path from 'node:path'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { db } from '@/lib/tgchat/yozish'
import type { MembershipPhoto, Officer } from '@/payload-types'

const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })

/** Kichik surat. `top` begona yozuvda null qaytaradi — ruxsat shu yerda hal bo‘ladi */
export async function suratJavobi(ctx: { params: Promise<{ id: string }> }, top: (y: Officer, id: number) => Promise<number | MembershipPhoto | null | undefined>): Promise<Response> {
  const id = Number((await ctx.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return yoq(404)
  const y = await sessiyaYetakchisi()
  if (!y) return yoq(404)
  try {
    const x = await top(y, id)
    const s = typeof x === 'number' ? await (await db()).findByID({ collection: 'membership-photos', id: x, depth: 0, overrideAccess: true, disableErrors: true }) : x
    if (!s?.filename) return yoq(404)
    const b = await kichikSurat(path.join(SURATLAR, path.basename(s.filename!)), { width: 180, height: 240, fit: 'cover' }, 80)
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'private, max-age=600', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    if (e instanceof SuratBand) return yoq(503)
    logError('yetakchi-surat', e)
    return yoq(500)
  }
}
