import { getUser } from '@/lib/boshqaruv/auth'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { tgFayl } from '@/lib/tgchat/api'
import { db } from '@/lib/tgchat/yozish'
import { suhbatTop } from '@/lib/yetakchi/suhbat'

export const dynamic = 'force-dynamic'

const KORSATISH: Record<string, string> = { rasm: 'image/jpeg', ovoz: 'audio/ogg', video: 'video/mp4' }
const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** Yozishmadagi fayl Telegramdan olinadi. Ruxsat: suhbatning o‘z yetakchisi yoki Kengash administratori */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return yoq(404)
  const m = await (await db()).findByID({ collection: 'leader-messages', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!m?.fileId || typeof m.thread !== 'number') return yoq(404)
  const y = await sessiyaYetakchisi()
  const mumkin = (y && (await suhbatTop(y, m.thread))) || (await getUser())?.role === 'admin'
  if (!mumkin) return yoq(404)
  try {
    const r = await tgFayl(m.fileId)
    const tur = KORSATISH[m.fileKind ?? '']
    return new Response(r.body, { headers: { 'Content-Type': tur ?? 'application/octet-stream', 'Content-Disposition': `${tur ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.fileName || 'fayl')}`, 'Cache-Control': 'private, max-age=3600', 'Content-Security-Policy': "default-src 'none'; sandbox", 'X-Content-Type-Options': 'nosniff' } })
  } catch (e) {
    logError('yetakchi-fayl', e)
    return yoq(502)
  }
}
