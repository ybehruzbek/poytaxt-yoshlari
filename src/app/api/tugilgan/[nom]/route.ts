import sharp from 'sharp'

import { getUser } from '@/lib/boshqaruv/auth'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { tugilganRasmi } from '@/lib/tabrik/tugilgan/rasm'
import { isFasl, isTJins, isToifa } from '@/lib/tabrik/tugilgan/umumiy'

export const dynamic = 'force-dynamic'

const yoq = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'private, no-store' } })
/** Namunadagi kunlar: har faslga bittadan */
const KUNI = { bahor: '03-21', yoz: '07-05', kuz: '10-24', qish: '01-02' }

/** Panel uchun namuna: `azo-qish-erkak` — toifa, fasl va jins. Ismlar o‘ylab topilgan */
export async function GET(_q: Request, ctx: { params: Promise<{ nom: string }> }) {
  if ((await getUser())?.role !== 'admin') return yoq(404)
  const [toifa, fasl, jins] = (await ctx.params).nom.split('-')
  if (!isToifa(toifa) || !isFasl(fasl) || !isTJins(jins)) return yoq(404)
  if (suratNavbatiTola()) return yoq(503)
  const yil = Number(bugunSana().slice(0, 4))
  try {
    const r = await tugilganRasmi({ ism: jins === 'erkak' ? 'Odil' : 'Nilufar', ota: jins === 'erkak' ? 'Yusupovich' : 'Anvar qizi', tug: `${yil - 20}-${KUNI[fasl]}`, toifa, jins }, `${yil}-${KUNI[fasl]}`, 'surat')
    return new Response(new Uint8Array(await sharp(r).resize(540).jpeg({ quality: 86 }).toBuffer()), { headers: { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' } })
  } catch (e) {
    logError('tugilgan-namuna', e)
    return yoq(500)
  }
}
