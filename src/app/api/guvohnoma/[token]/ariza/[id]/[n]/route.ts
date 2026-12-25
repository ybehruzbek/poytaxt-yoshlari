import { readFile } from 'node:fs/promises'
import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'

import { yetakchiKaliti } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' } })

/** Bosqich arizasiga biriktirilgan dalil: faqat shu OTTning amaldagi yetakchisi, tavsiyasi kutilayotgan paytda ochadi */
export async function GET(req: Request, ctx: { params: Promise<{ token: string; id: string; n: string }> }) {
  const p = await ctx.params
  const [id, n] = [Number(p.id), Number(p.n)]
  if (!Number.isSafeInteger(id) || id < 1 || ![0, 1, 2].includes(n)) return xato(404)
  if (rateLimited(clientIp(req.headers), 'guvohnoma')) return xato(429)
  try {
    const y = await yetakchiKaliti(p.token)
    if (!y) return xato(404)
    const a = await (await getPayload({ config })).findByID({ collection: 'level-requests', id, depth: 1, overrideAccess: true, disableErrors: true })
    const f = a?.status === 'tavsiya' && a.place === y.place ? a.files?.[n] : null
    if (!f || typeof f !== 'object' || !f.filename) return xato(404)
    const b = await readFile(path.join(process.cwd(), 'private-uploads/appeal-files', path.basename(f.filename)))
    const rasm = /^image\/(jpeg|png|webp)$/.test(f.mimeType ?? '')
    return new Response(new Uint8Array(b), {
      headers: {
        'Content-Type': rasm ? f.mimeType! : 'application/octet-stream',
        'Content-Disposition': `${rasm ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(f.filename)}`,
        'Cache-Control': 'private, no-store',
        'X-Content-Type-Options': 'nosniff',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch (e) {
    logError('bosqich-fayl', e)
    return xato(500)
  }
}
