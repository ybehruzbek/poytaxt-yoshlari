import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { parolsizJavob } from '@/lib/boshqaruv/ruxsat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { hisobot } from '@/lib/hisobot'
import { davrOl, SARA } from '@/lib/hisobot-turi'
import { logError } from '@/lib/log-error'
import { xlsx } from '@/lib/xlsx'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** OTTlar kesimidagi hisobot Excel shaklida: faqat administrator */
export async function GET(req: Request) {
  const user = await getUser()
  if (user?.role !== 'admin') return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  const rad = await parolsizJavob()
  if (rad) return rad
  try {
    const davr = davrOl(new URL(req.url).searchParams.get('davr'))
    const { l } = await hisobot(davr)
    const ustunlar: [string, number][] = [['Oliy ta’lim tashkiloti', 60], ['Yoshlar yetakchisi', 36], ['Kabineti', 14], [SARA.azo, 11], [`Oxirgi ${davr} kunda qo‘shilgan`, 28], [SARA.kengash, 18], [SARA.yonalish, 25], [SARA.fakultet, 28], [SARA.fakyonalish, 33], ['Koordinatori bor fakultetlar', 29], [SARA.ariza, 17]]
    const fayl = await xlsx(
      'Hisobot',
      ustunlar.map(([t, eni]) => ({ t, eni })),
      [...l].sort((a, b) => b.azo - a.azo || a.ott.localeCompare(b.ott, 'uz')).map((x) => [x.ott, x.yetakchi || 'Guvohnoma olmagan', x.kabinet ? 'Ochilgan' : 'Ochilmagan', x.azo, x.yangi, x.kengash, x.yonalish, x.fakultet, x.fakyonalish, x.fakultetlar, x.ariza]),
    )
    ;(await getPayloadClient()).logger.info(`[hisobot] Excel yuklandi: xodim #${user.id}, ${l.length} ta OTT`)
    return new Response(new Uint8Array(fayl), {
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="hisobot-${bugunSana()}.xlsx"`,
        'Cache-Control': 'private, no-store',
        'X-Robots-Tag': 'noindex',
      },
    })
  } catch (e) {
    logError('hisobot-excel', e)
    return new Response(null, { status: 500 })
  }
}
