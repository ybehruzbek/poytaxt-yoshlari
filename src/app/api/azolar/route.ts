import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { parolsizJavob } from '@/lib/boshqaruv/ruxsat'
import { azolarExcel } from '@/lib/boshqaruv/azolar'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** A’zolar ro‘yxati Excel shaklida: faqat administrator. Kim va nechta yozuv yuklagani jurnalga yoziladi. */
export async function GET(req: Request) {
  const user = await getUser()
  if (user?.role !== 'admin') return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  const rad = await parolsizJavob()
  if (rad) return rad
  try {
    const sp = Object.fromEntries(new URL(req.url).searchParams)
    const { fayl, soni } = await azolarExcel(sp)
    ;(await getPayloadClient()).logger.info(`[a’zolar] Excel yuklandi: xodim #${user.id}, ${soni} ta yozuv`)
    return new Response(new Uint8Array(fayl), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="azolar-${bugunSana()}.xlsx"`,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch (e) {
    logError('azolar-excel', e)
    return new Response(null, { status: 500 })
  }
}
