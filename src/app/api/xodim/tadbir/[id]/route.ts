import { getPayloadClient, getUser } from '@/lib/boshqaruv/auth'
import { parolsizJavob } from '@/lib/boshqaruv/ruxsat'
import { qatnashchilar } from '@/lib/boshqaruv/tadbir'
import { JAVOBI, VAZIFA } from '@/lib/tadbir/ball'
import { tadbirOl } from '@/lib/tadbir/baza'
import { kuni, soati } from '@/lib/tadbir/xabar'

export const dynamic = 'force-dynamic'
// “=”, “+”, “-”, “@” bilan boshlangan matn Excelda formula bo‘lib ishlab ketmasin
const katak = (x: string | number) => {
  const s = String(x)
  return `"${(/^[=+\-@\t\r]/.test(s) ? `'${s}` : s).replace(/"/g, '""')}"`
}

/** Tadbir ro‘yxati Excel uchun (CSV) */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const user = await getUser()
  if (!user || (user.role !== 'admin' && user.role !== 'operator')) return new Response(null, { status: 404 })
  const rad = await parolsizJavob()
  if (rad) return rad
  const t = await tadbirOl(Number((await ctx.params).id))
  if (!t) return new Response(null, { status: 404 })
  const q = (await qatnashchilar(t.id)).map((x, i) => [i + 1, x.ism, x.joy, x.tel, x.azo ? 'Ha' : 'Yo‘q', JAVOBI[x.holat], x.chaqirgan, x.keldi ? 'Keldi' : 'Kelmadi', x.keldi && `${kuni(x.keldi)} ${soati(x.keldi)}`, x.keldi && VAZIFA[x.vazifa].t, x.soat || '', x.baho || '', x.fikr])
  const matn = [['№', 'Familiya, ism', 'O‘qish yoki ish joyi', 'Telefon', 'A’zo', 'Javobi', 'Kim chaqirgan', 'Davomat', 'Kelgan vaqti', 'Vazifasi', 'Soat', 'Bahosi', 'Fikri'], ...q].map((r) => r.map(katak).join(';')).join('\r\n')
  // kim yuklagani jurnalga yoziladi: ro‘yxatda telefon raqamlari bor
  ;(await getPayloadClient()).logger.info(`[tadbir] Ro‘yxat yuklandi: xodim #${user.id}, tadbir #${t.id}, ${q.length} ta yozuv`)
  return new Response(`\uFEFF${matn}`, { headers: { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="tadbir-${t.id}.csv"`, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' } })
}
