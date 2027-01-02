import path from 'node:path'

import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { chizilgan } from '@/lib/guvohnoma/chizilgan'
import { FAYLLAR, SURATLAR } from '@/lib/guvohnoma/chizish'
import { isDaraja } from '@/lib/guvohnoma/daraja'
import type { Hujjat } from '@/lib/guvohnoma/hujjat'
import { kichikSurat, SuratBand } from '@/lib/guvohnoma/kichik-surat'
import { shundanOlingan } from '@/lib/guvohnoma/surat-cheklov'
import { NavbatTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const BOSH = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' }
const xato = (status: number) => new Response(null, { status, headers: BOSH })

/**
 * Panel uchun: a’zo yoki yetakchining kichik surati (surat.webp, tekshirish uchun surat-katta.webp) va guvohnoma fayllari. Faqat administrator va operator.
 * Shaxsiy havola kaliti kerak emas; bekor qilingan guvohnoma ham ko‘rinadi.
 */
export async function GET(req: Request, ctx: { params: Promise<{ tur: string; id: string; fayl: string }> }) {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'operator') return xato(403)
  const { tur, id: xom, fayl } = await ctx.params
  const id = Number(xom)
  if ((tur !== 'azo' && tur !== 'rahbar' && tur !== 'volontyor') || !Number.isSafeInteger(id) || id < 1) return xato(404)
  const f = Object.hasOwn(FAYLLAR, fayl) ? FAYLLAR[fayl] : null
  if (!f && fayl !== 'surat.webp' && fayl !== 'surat-katta.webp') return xato(404)
  try {
    const payload = await getPayloadClient()
    const o = { id, depth: 0, overrideAccess: true, disableErrors: true } as const
    const m = tur === 'azo' ? await payload.findByID({ collection: 'memberships', ...o }) : tur === 'volontyor' ? await payload.findByID({ collection: 'volunteers', ...o }) : await payload.findByID({ collection: 'officers', ...o })
    if (!m) return xato(404)
    if (!f) {
      // olib tashlangan surat faqat shu guvohnomadan olingani jurnalda bo‘lsa ko‘rsatiladi
      const olingan = Number(new URL(req.url).searchParams.get('olingan'))
      const surat = olingan ? ((await shundanOlingan(tur, id, olingan)) ? olingan : null) : m.photo
      const s = typeof surat === 'number' ? await payload.findByID({ collection: 'membership-photos', ...o, id: surat }) : null
      if (!s?.filename) return xato(404)
      const b = await kichikSurat(path.join(SURATLAR, path.basename(s.filename)), fayl === 'surat-katta.webp' ? { width: 240, height: 320, fit: 'cover' } : { width: 96, height: 128, fit: 'cover' })
      return new Response(new Uint8Array(b), { headers: { ...BOSH, 'Content-Type': 'image/webp' } })
    }
    if (!m.certNo) return xato(404)
    const sp = new URL(req.url).searchParams
    // bosqich berilishidan oldin namunasi ko‘rsatiladi: bazaga yozilmaydi, faqat ekrandagi rasm uchun
    const bosqich = sp.get('bosqich')
    if (bosqich && (tur !== 'azo' || !isDaraja(bosqich) || !fayl.endsWith('.webp'))) return xato(400)
    const b = await chizilgan({ tur, m: bosqich ? { ...m, level: bosqich } : m } as Hujjat, fayl)
    const yuklash = sp.has('yuklash')
    return new Response(new Uint8Array(b), {
      headers: { ...BOSH, 'Content-Type': f.tur, 'Content-Disposition': `${yuklash ? 'attachment' : 'inline'}; filename="${m.certNo}-${fayl}"` },
    })
  } catch (e) {
    if (e instanceof SuratBand || e instanceof NavbatTola) return xato(503)
    logError('xodim-guvohnoma', e)
    return xato(500)
  }
}
