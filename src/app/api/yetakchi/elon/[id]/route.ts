import { getUser } from '@/lib/boshqaruv/auth'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { tgFayl, TgXato } from '@/lib/tgchat/api'
import { db } from '@/lib/tgchat/yozish'
import { yetakchiChati } from '@/lib/yetakchi/azolar'

export const dynamic = 'force-dynamic'

const KORSATISH: Record<string, string> = { rasm: 'image/jpeg', video: 'video/mp4' }
const yoq = (status: number, matn?: string) => new Response(matn ?? null, { status, headers: { 'Cache-Control': 'private, no-store', 'Content-Type': 'text/plain; charset=utf-8' } })

/** E’longa biriktirilgan fayl Telegramdan olinadi. Ruxsat: e’lonni yuborgan yetakchi yoki Kengash administratori */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return yoq(404)
  const e = await (await db()).findByID({ collection: 'leader-posts', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!e?.fileId) return yoq(404)
  const y = await sessiyaYetakchisi()
  if (!(y && e.place === y.place && e.leaderChat === yetakchiChati(y)) && (await getUser())?.role !== 'admin') return yoq(404)
  try {
    const r = await tgFayl(e.fileId)
    const tur = KORSATISH[e.fileKind ?? '']
    return new Response(r.body, {
      headers: {
        'Content-Type': tur ?? 'application/octet-stream',
        'Content-Disposition': `${tur ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(e.fileName || 'fayl')}`,
        'Cache-Control': 'private, max-age=3600',
        'Content-Security-Policy': "default-src 'none'; sandbox",
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch (x) {
    // botlar 20 MB dan katta faylni qaytarib ololmaydi: u a’zolarga boradi, lekin faqat Telegramda ochiladi
    if (x instanceof TgXato && x.kod === 400) return yoq(413, 'Fayl katta, uni Telegramdagi nusxasidan oching.')
    logError('yetakchi-elon-fayl', x)
    return yoq(502)
  }
}
