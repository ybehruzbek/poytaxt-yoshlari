import { getUser } from '@/lib/boshqaruv/auth'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { idsi, tuzilmaOl } from '@/lib/tuzilma/baza'
import { tuzilmaBelgisi } from '@/lib/tuzilma/chizish'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const xato = (status: number) => new Response(null, { status, headers: { 'Cache-Control': 'no-store' } })

/** Tuzilma logotipi. Ro‘yxatdan o‘tmaganiniki faqat rahbari, tashkilot yetakchisi va xodimga ko‘rinadi */
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params
  try {
    const o = /^\d{1,9}$/.test(id) ? await tuzilmaOl(Number(id)) : null
    if (!o?.logo) return xato(404)
    const ochiq = o.status === 'qabul'
    if (!ochiq && (await kabinetChat())?.id !== idsi(o.head) && (await sessiyaYetakchisi())?.place !== o.place && !(await getUser())) return xato(404)
    return new Response(new Uint8Array(await tuzilmaBelgisi(o, 320)), { headers: { 'Content-Type': 'image/png', 'Cache-Control': ochiq ? 'public, max-age=3600' : 'private, no-store' } })
  } catch (e) {
    logError('tuzilma-logo', e)
    return xato(500)
  }
}
