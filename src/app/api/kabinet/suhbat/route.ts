import { kabinetChat } from '@/lib/kabinet/sessiya'
import { kengashXabarlari, yetakchiSuhbati, yetakchiXabarlari } from '@/lib/kabinet/suhbat'

export const dynamic = 'force-dynamic'

/**
 * Ochiq yozishmada yangilik bormi: oxirgi xabar va yozishma holati. Oyna buni har 8 soniyada so‘raydi va faqat o‘zgarganda
 * sahifani yangilaydi: aks holda har safar butun kabinet qayta hisoblanardi.
 */
export async function GET(req: Request) {
  const c = await kabinetChat()
  if (!c) return new Response(null, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
  const p = new URL(req.url).searchParams
  const id = Number(p.get('suhbat'))
  const t = p.get('kimga') === 'yetakchi' ? await yetakchiSuhbati(c.id, Number.isSafeInteger(id) && id > 0 ? id : undefined) : null
  const l = p.get('kimga') === 'yetakchi' ? (t ? await yetakchiXabarlari(t) : []) : await kengashXabarlari(c.id)
  return Response.json({ oxirgi: l.at(-1)?.id ?? '', holat: t?.status ?? '' }, { headers: { 'Cache-Control': 'private, no-store' } })
}
