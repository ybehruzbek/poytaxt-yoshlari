import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { logError } from '@/lib/log-error'
import { reyting } from '@/lib/material/holat'
import { davrKaliti, KORSATKICH } from '@/lib/material/reyting'
import { xlsx } from '@/lib/xlsx'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const v = (n: number | null) => (n === null ? '' : String(n).replace('.', ','))

/** Davr hisoboti Excel shaklida: matbuot xizmati va administrator */
export async function GET(req: Request) {
  const user = await getUser()
  if (user?.role !== 'admin' && user?.role !== 'muharrir') return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  const d = davrKaliti(new URL(req.url).searchParams.get('k') ?? '')
  if (!d) return new Response(null, { status: 400 })
  try {
    const { l, yakun } = await reyting(d)
    const fayl = await xlsx(
      `Reyting ${d.kalit}`,
      [['Guruh', 24], ['O‘rin', 8], ['Boshlang‘ich tashkilot', 56], ['Umumiy ball', 13], ...KORSATKICH.map((k): [string, number] => [`${k.t} (${k.vazn})`, 22]), ['Yuborilgan', 12], ['E’lon qilingan', 15], ['Qaytarilgan', 13], ['Rad etilgan', 13], ['O‘rtacha sifat', 14], ['Ko‘rishlar', 12], ['Baho va reaksiyalar', 19], ['Oxirgi material', 16], ['Holati', 16]].map(([t, eni]) => ({ t: String(t), eni: Number(eni) })),
      l.map((n) => [n.guruh, n.orin ? String(n.orin) : '', n.place, v(n.ball), ...KORSATKICH.map((k) => (n.qism ? v(Math.round(n.qism[k.k] * k.vazn * 10) / 10) : '')), String(n.yuborilgan), String(n.elon), String(n.qaytarilgan), String(n.rad), v(n.sifat), String(n.korish), String(n.ovoz), n.oxirgi ? new Date(n.oxirgi).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' }) : '', yakun ? 'Yakunlangan' : 'Dastlabki']),
    )
    ;(await getPayloadClient()).logger.info(`[reyting] Excel yuklandi: xodim #${user.id}, ${d.kalit}`)
    return new Response(new Uint8Array(fayl), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="reyting-${d.kalit}.xlsx"`, 'Cache-Control': 'private, no-store' } })
  } catch (e) {
    logError('reyting-excel', e)
    return new Response(null, { status: 500 })
  }
}
