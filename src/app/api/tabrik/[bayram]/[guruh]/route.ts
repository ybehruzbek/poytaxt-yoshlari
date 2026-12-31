import sharp from 'sharp'

import { getUser } from '@/lib/boshqaruv/auth'
import { suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { isGuruh, NAMUNALAR, tayyormi, yozuvlarOl } from '@/lib/tabrik/bayramlar'
import { bayramOl } from '@/lib/tabrik/baza'
import { tabrikRasmi } from '@/lib/tabrik/rasm'

export const dynamic = 'force-dynamic'

const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })

/** Panel uchun namuna: tabriknomaning o‘zi, faqat kichikroq. `joy` — hali saqlanmagan yozuvlar (JSON), `n` — namuna odam */
export async function GET(q: Request, ctx: { params: Promise<{ bayram: string; guruh: string }> }) {
  if ((await getUser())?.role !== 'admin') return yoq(404)
  const { bayram, guruh } = await ctx.params
  const b = await bayramOl(bayram)
  if (!b || !isGuruh(guruh) || !tayyormi(b, guruh)) return yoq(404)
  if (suratNavbatiTola()) return yoq(503)
  const p = new URL(q.url).searchParams
  let joy: ReturnType<typeof yozuvlarOl> = null
  try {
    joy = yozuvlarOl(JSON.parse(p.get('joy') ?? 'null'))
  } catch {
    return yoq(400)
  }
  try {
    const r = await tabrikRasmi(joy ? { ...b, joy: { ...b.joy, [guruh]: joy } } : b, guruh, NAMUNALAR[Number(p.get('n'))] ?? NAMUNALAR[0], 'surat')
    const kichik = await sharp(r).resize(540).jpeg({ quality: 86 }).toBuffer()
    return new Response(new Uint8Array(kichik), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=600' } })
  } catch (e) {
    logError('tabrik-namuna', e)
    return yoq(500)
  }
}
