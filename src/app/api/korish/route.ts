import { getPayload } from 'payload'

import config from '@payload-config'
import { logError } from '@/lib/log-error'
import { korildi, type KorishTuri } from '@/lib/material/korish'
import { clientIp, rateLimited } from '@/lib/rate-limit'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const TUR: KorishTuri[] = ['news', 'albums', 'videos']
const ok = () => new Response(null, { status: 204, headers: { 'Cache-Control': 'no-store' } })

/** Material ochildi: brauzer 4 soniya o‘qigandan keyin yuboradi. Xodim va kabinetga kirgan odam sanalmaydi */
export async function POST(req: Request) {
  const u = new URL(req.url)
  const tur = u.searchParams.get('t') as KorishTuri
  const id = Number(u.searchParams.get('id'))
  if (!TUR.includes(tur) || !Number.isSafeInteger(id) || id < 1) return ok()
  if (req.headers.get('sec-fetch-site') && req.headers.get('sec-fetch-site') !== 'same-origin') return ok()
  if (/(?:^|;\s*)(payload-token|yetakchi)=/.test(req.headers.get('cookie') ?? '')) return ok()
  const ip = clientIp(req.headers)
  if (rateLimited(ip, 'korish')) return ok()
  try {
    const n = await (await getPayload({ config })).count({ collection: tur, where: tur === 'news' ? { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] } : { id: { equals: id } }, overrideAccess: true })
    if (n.totalDocs) await korildi(tur, id, ip, req.headers.get('user-agent') ?? '')
  } catch (e) {
    logError('korish', e)
  }
  return ok()
}
