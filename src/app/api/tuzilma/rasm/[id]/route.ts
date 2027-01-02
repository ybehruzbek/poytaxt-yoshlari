import path from 'node:path'

import { getUser } from '@/lib/boshqaruv/auth'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { db } from '@/lib/tgchat/yozish'
import { idsi, tuzilmaOl } from '@/lib/tuzilma/baza'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const PAPKA = path.join(process.cwd(), 'private-uploads/tuzilma-suratlari')
const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Yangilik surati. Tasdiqlanmagani faqat rahbariga, tashkilot yetakchisiga va administratorga ko‘rinadi */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  try {
    const s = /^\d{1,9}$/.test(id) ? await (await db()).findByID({ collection: 'student-org-photos', id: Number(id), depth: 1, overrideAccess: true, disableErrors: true }) : null
    const n = s && typeof s.news === 'object' ? s.news : null
    const o = n && (await tuzilmaOl(idsi(n.org)!))
    if (!s?.filename || !n || !o) return xato(404)
    const ochiq = n.status === 'qabul' && o.status === 'qabul'
    if (!ochiq && (await kabinetChat())?.id !== idsi(o.head) && !(o.place && (await sessiyaYetakchisi())?.place === o.place) && (await getUser())?.role !== 'admin') return xato(404)
    const eni = new URL(req.url).searchParams.get('k') === '480' ? 480 : 1400
    const b = await kichikSurat(path.join(PAPKA, path.basename(s.filename)), { width: eni, height: eni, fit: 'inside', withoutEnlargement: true }, 82)
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': ochiq ? 'public, max-age=3600' : 'private, no-store' } })
  } catch (e) {
    if (e instanceof SuratBand) return xato(503)
    logError('tuzilma-rasm', e)
    return xato(500)
  }
}
