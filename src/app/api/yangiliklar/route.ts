import { isLocale } from '@/i18n/config'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { logError } from '@/lib/log-error'
import { isTurkum, yangiliklar } from '@/lib/yangiliklar'

export const dynamic = 'force-dynamic'

/** “Ko‘proq ko‘rsatish”: saytdagi yangiliklar ro‘yxatining keyingi bo‘lagi. Faqat e’lon qilingan, hammaga ochiq ma’lumot */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams
  const [til, turkum, dan] = [p.get('til') ?? '', p.get('turkum'), Number(p.get('dan'))]
  const teg = toJoriyAlifbo((p.get('teg') ?? '').trim().slice(0, 80))
  if (!isLocale(til) || (turkum && !isTurkum(turkum)) || !Number.isSafeInteger(dan) || dan < 0 || dan > 100_000) return new Response(null, { status: 400 })
  try {
    return Response.json(await yangiliklar({ locale: til, teg: teg || undefined, turkum: isTurkum(turkum) ? turkum : undefined, dan }), { headers: { 'Cache-Control': 'public, max-age=60' } })
  } catch (e) {
    logError('yangiliklar', e)
    return new Response(null, { status: 500 })
  }
}
