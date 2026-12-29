import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { getUser } from '@/lib/boshqaruv/auth'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { tgFayl } from '@/lib/tgchat/api'
import { db } from '@/lib/tgchat/yozish'
import { ijroTop, joriyBosh } from '@/lib/yetakchi/ijro'
import type { AppealFile } from '@/payload-types'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const KORSATISH: Record<string, string> = { rasm: 'image/jpeg', ovoz: 'audio/ogg', video: 'video/mp4' }
const PAPKA = path.join(process.cwd(), 'private-uploads/appeal-files')
const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
const javob = (b: BodyInit | null, tur: string | undefined, nom: string) =>
  new Response(b, { headers: { 'Content-Type': tur ?? 'application/octet-stream', 'Content-Disposition': `${tur ? 'inline' : 'attachment'}; filename*=UTF-8''${encodeURIComponent(nom)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' } })

/**
 * Murojaat ijrosidagi maxfiy fayllar: `murojaat/ID` — murojaatchi biriktirgani (Kengash ruxsat bergan bo‘lsa), `qadam/ID` — yozishma va natijadagisi.
 * Ruxsat: murojaat yo‘naltirilgan OTTning amaldagi yetakchisi yoki Kengash administratori va operatori.
 */
export async function GET(_: Request, ctx: { params: Promise<{ tur: string; id: string }> }) {
  const { tur, id: xom } = await ctx.params
  const id = Number(xom)
  if (!Number.isSafeInteger(id) || id < 1 || (tur !== 'murojaat' && tur !== 'qadam')) return yoq(404)
  const payload = await db()
  const q = tur === 'qadam' ? await payload.findByID({ collection: 'appeal-steps', id, depth: 1, overrideAccess: true, disableErrors: true }) : null
  if (tur === 'qadam' && !q) return yoq(404)
  const murojaat = q ? (typeof q.appeal === 'object' ? q.appeal.id : q.appeal) : id
  const u = await getUser()
  const xodim = u?.role === 'admin' || u?.role === 'operator'
  const y = xodim ? null : await sessiyaYetakchisi()
  const a = y ? await ijroTop(y, murojaat) : null
  if (!xodim && (!a || (tur === 'murojaat' && !a.ijroFayl))) return yoq(404)
  if (!xodim && q && q.id < (await joriyBosh(murojaat))) return yoq(404) // avvalgi tashkilot bilan yozishmadagi fayl
  try {
    if (q?.fileId && !q.hujjat) {
      const r = await tgFayl(q.fileId)
      return javob(r.body, KORSATISH[q.fileKind ?? ''], q.fileName || 'fayl')
    }
    const m = a ?? (tur === 'murojaat' ? await payload.findByID({ collection: 'appeals', id, depth: 1, overrideAccess: true, disableErrors: true }) : null)
    const f = (q ? q.hujjat : m?.file) as AppealFile | number | null | undefined
    if (!f || typeof f !== 'object' || !f.filename) return yoq(404)
    const b = await readFile(path.join(PAPKA, path.basename(f.filename)))
    return javob(new Uint8Array(b), /^(image\/(jpeg|png|webp)|application\/pdf)$/.test(f.mimeType ?? '') ? f.mimeType! : undefined, q?.fileName || f.filename)
  } catch (e) {
    logError('ijro-fayl', e)
    return yoq(502)
  }
}
