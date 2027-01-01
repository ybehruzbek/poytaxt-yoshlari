import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { ijroBelgisi, suhbatBelgisi } from '@/lib/yetakchi/belgi'
import { sonlar } from '@/lib/yetakchi/suhbat'

export const dynamic = 'force-dynamic'
const BOSH = { 'Cache-Control': 'private, no-store' }

/** Yetakchi kabineti: ochiq oynada yangilik bormi. `suhbat` yoki `ijro` berilsa — shu oynaning belgisi, bo‘lmasa — menyudagi sonlar */
export async function GET(req: Request) {
  const y = await sessiyaEgasi()
  if (!y) return new Response(null, { status: 401, headers: BOSH })
  const p = new URL(req.url).searchParams
  const id = Number(p.get('suhbat') ?? p.get('ijro'))
  if (!p.has('suhbat') && !p.has('ijro')) return Response.json({ b: JSON.stringify(await sonlar(y)) }, { headers: BOSH })
  // yozishmalar faqat yetakchining o‘ziga ochiq: material tayyorlaydigan koordinator ko‘rmaydi
  if (!amaldagi(y) || !Number.isSafeInteger(id) || id < 1) return new Response(null, { status: 404, headers: BOSH })
  return Response.json({ b: await (p.has('suhbat') ? suhbatBelgisi(y, id) : ijroBelgisi(y, id)) }, { headers: BOSH })
}
