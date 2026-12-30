import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { tgFayl } from '@/lib/tgchat/api'
import { db } from '@/lib/tgchat/yozish'

export const dynamic = 'force-dynamic'
const KORSATISH: Record<string, string> = { rasm: 'image/jpeg', ovoz: 'audio/ogg', video: 'video/mp4' }
const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
const idsi = (x: unknown) => (x && typeof x === 'object' ? (x as { id: number }).id : x)

/** A’zoning o‘z yozishmasidagi fayl: faqat shu suhbat egasiga */
export async function GET(_: Request, ctx: { params: Promise<{ tur: string; id: string }> }) {
  const { tur, id: xom } = await ctx.params
  const id = Number(xom)
  const c = await kabinetChat()
  if (!c || !Number.isSafeInteger(id) || id < 1 || (tur !== 'yetakchi' && tur !== 'kengash')) return yoq(404)
  const p = await db()
  const o = { id, overrideAccess: true, disableErrors: true } as const
  const m = tur === 'yetakchi' ? await p.findByID({ collection: 'leader-messages', depth: 1, ...o }) : await p.findByID({ collection: 'tg-messages', depth: 0, ...o })
  const egasi = m && ('thread' in m ? idsi((m.thread as { chat?: unknown } | null)?.chat) : idsi(m.chat))
  if (!m?.fileId || egasi !== c.id || m.dir === 'tizim') return yoq(404)
  try {
    const r = await tgFayl(m.fileId)
    const t = KORSATISH[m.fileKind ?? '']
    return new Response(r.body, { headers: { 'Content-Type': t ?? 'application/octet-stream', 'Content-Disposition': `${t ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.fileName || 'fayl')}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('kabinet-fayl', e)
    return yoq(502)
  }
}
