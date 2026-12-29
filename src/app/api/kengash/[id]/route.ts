import path from 'node:path'

import config from '@payload-config'
import { getPayload } from 'payload'
import sharp from 'sharp'

import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { saytda } from '@/lib/guvohnoma/kengash'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Yoshlar kengashi sahifasidagi surat: faqat saytda ko‘rsatishga rozi va guvohnomasi amalda bo‘lganlarniki */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id)
  if (!Number.isSafeInteger(id) || id < 1) return xato(404)
  if (navbatTola()) return xato(503)
  try {
    const o = await (await getPayload({ config })).findByID({ collection: 'officers', id, depth: 1, overrideAccess: true, disableErrors: true })
    // yetakchi sahifa uchun ijodiy surat qo‘ygan bo‘lsa, shu chiqadi; guvohnomadagi surat o‘zgarmaydi
    const s = o && saytda(o) ? (o.pagePhoto ?? o.photo) : null
    const f = s && typeof s === 'object' ? s.filename : null
    if (!f) return xato(404)
    const fayl = path.join(SURATLAR, path.basename(f))
    // surat o‘z foni bilan chiqadi: foni olinsa, soch atrofida dog‘ va devor qoldig‘i qolar edi
    const b = await navbatda(() => sharp(fayl).rotate().resize(600, 800, { fit: 'cover', position: 'top' }).webp({ quality: 84 }).toBuffer())
    return new Response(new Uint8Array(b), { headers: { 'Content-Type': 'image/webp', 'Cache-Control': 'public, max-age=600' } })
  } catch (e) {
    logError('kengash-surat', e)
    return xato(500)
  }
}
