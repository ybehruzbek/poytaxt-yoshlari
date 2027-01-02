import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { parolsizJavob } from '@/lib/boshqaruv/ruxsat'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { DARAJA, faollik } from '@/lib/tuzilma/faollik'
import { ishlar, joyi, oyNomi, rasmiyNomi, tarkib, toliqNomi, turi, TUZILMA_HOLATI, xulosaNomi, yonalish } from '@/lib/tuzilma/tur'
import { xlsx } from '@/lib/xlsx'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const USTUN: [string, number][] = [['Reyestr raqami', 16], ['Nomi', 50], ['Turi', 22], ['Yo‘nalishi', 34], ['Ikkinchi yo‘nalishi', 30], ['Faoliyat joyi', 60], ['Tashkil topgan', 15], ['Jami a’zolari', 14], ['Faol a’zolari', 14], ['Qizlar', 10], ['Universitet tan olganmi', 32], ['Yig‘ilishi', 18], ['Faolligi, ball', 15], ['Faolligi', 32], ['Yetakchi xulosasi', 26], ['Oxirgi ishi', 60], ['Oxirgi ish vaqti', 16], ['Rahbari', 36], ['Vazifasi', 20], ['Telefon', 20], ['Boshqaruvda, kishi', 14], ['Boshqaruv tarkibi', 60], ['Telegram', 24], ['Instagram', 24], ['Kerakli yordam', 50], ['Nimaga qiynaladi', 60], ['Yaqin rejalari', 60], ['Holati', 28], ['Ariza sanasi', 14]]

/** Inventarizatsiya ro‘yxati Excel shaklida: telefon raqamlari bor, faqat administrator parol bilan kirganda */
export async function GET() {
  const user = await getUser()
  if (user?.role !== 'admin') return new Response(null, { status: 403, headers: { 'Cache-Control': 'no-store' } })
  const rad = await parolsizJavob()
  if (rad) return rad
  try {
    const p = await getPayloadClient()
    const bugun = bugunSana()
    const l = (await p.find({ collection: 'student-orgs', sort: 'createdAt', limit: 10_000, depth: 1, pagination: false, overrideAccess: true })).docs
    const news = new Map<number, string[]>()
    for (const n of (await p.find({ collection: 'student-org-news', where: { status: { equals: 'qabul' } }, limit: 50_000, depth: 0, pagination: false, overrideAccess: true })).docs) news.set(Number(n.org), [...(news.get(Number(n.org)) ?? []), n.day])
    const fayl = await xlsx(
      'Tuzilmalar',
      USTUN.map(([t, eni]) => ({ t, eni })),
      l.map((o) => {
        const f = faollik({ ...o, news: news.get(o.id) }, bugun)
        const oxirgi = [...ishlar(o.works)].sort((a, b) => b.oy.localeCompare(a.oy))[0]
        const tel = o.head && typeof o.head === 'object' ? (o.head.phone ?? o.headPhone ?? '') : (o.headPhone ?? '')
        return [o.certNo ?? '', toliqNomi(o), turi(o.kind).t, yonalish(o.direction).t, o.direction2 ? yonalish(o.direction2).t : '', joyi(o), o.founded, o.total ?? '', o.size, o.girls ?? '', rasmiyNomi(o.official), o.often ?? '', f.ball, DARAJA[f.daraja].t, xulosaNomi(o.leaderView), oxirgi?.t ?? '', oxirgi ? oyNomi(oxirgi.oy) : '', o.headName, o.headRole, tel, tarkib(o.team).length + 1, tarkib(o.team).map((x) => `${x.n} (${x.v}${x.t ? `, ${x.t}` : ''})`).join('; '), o.telegram ? `@${o.telegram}` : '', o.instagram ? `@${o.instagram}` : '', Array.isArray(o.needs) ? o.needs.join(', ') : '', o.problem ?? '', o.plan ?? '', TUZILMA_HOLATI[o.status].t, nuqtali(bugunSana(new Date(o.createdAt)))]
      }),
    )
    p.logger.info(`[tuzilmalar] Excel yuklandi: xodim #${user.id}, ${l.length} ta tuzilma`)
    return new Response(new Uint8Array(fayl), { headers: { 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Disposition': `attachment; filename="tuzilmalar-${bugun}.xlsx"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
  } catch (e) {
    logError('tuzilmalar-excel', e)
    return new Response(null, { status: 500 })
  }
}
