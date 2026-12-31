import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { parolsizJavob } from '@/lib/boshqaruv/ruxsat'
import { iqtidorExcel } from '@/lib/boshqaruv/anketa'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Iqtidorlar ro‘yxati Excel shaklida: faqat administrator, faqat ochiq javoblar */
export async function GET(req: Request) {
  const user = await getUser()
  if (user?.role !== 'admin') return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  const rad = await parolsizJavob()
  if (rad) return rad
  try {
    const { fayl, soni } = await iqtidorExcel(Object.fromEntries(new URL(req.url).searchParams))
    ;(await getPayloadClient()).logger.info(`[iqtidorlar] Excel yuklandi: xodim #${user.id}, ${soni} ta yozuv`)
    return new Response(new Uint8Array(fayl), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="iqtidorlar-${bugunSana()}.xlsx"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('iqtidorlar-excel', e)
    return new Response(null, { status: 500 })
  }
}
