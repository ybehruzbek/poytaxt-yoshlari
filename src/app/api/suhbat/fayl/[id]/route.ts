import { getPayloadClient } from '@/lib/boshqaruv/auth'
import { isId } from '@/lib/boshqaruv/guard'
import { suhbatXodimi } from '@/lib/boshqaruv/suhbat'
import { logError } from '@/lib/log-error'
import { tgFayl } from '@/lib/tgchat/api'

export const dynamic = 'force-dynamic'

/** Suhbatdagi fayl: Telegramdan olinadi. Rasm, ovoz va video ko‘rsatiladi, qolgani faqat yuklab olinadi. */
const KORSATISH: Record<string, string> = { rasm: 'image/jpeg', ovoz: 'audio/ogg', video: 'video/mp4' }

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  if (!(await suhbatXodimi())) return new Response(null, { status: 403 })
  const id = Number((await ctx.params).id)
  if (!isId(id)) return new Response(null, { status: 404 })
  const m = await (await getPayloadClient()).findByID({ collection: 'tg-messages', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!m?.fileId) return new Response(null, { status: 404 })
  try {
    const r = await tgFayl(m.fileId)
    const tur = KORSATISH[m.fileKind ?? '']
    return new Response(r.body, {
      headers: {
        'Content-Type': tur ?? 'application/octet-stream',
        'Content-Disposition': `${tur ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(m.fileName || 'fayl')}`,
        'Cache-Control': 'private, max-age=3600',
        'Content-Security-Policy': "default-src 'none'; sandbox",
      },
    })
  } catch (e) {
    logError('telegram-fayl', e)
    return new Response(null, { status: 502 })
  }
}
