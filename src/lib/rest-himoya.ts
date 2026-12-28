import 'server-only'

import { clientIp, rateLimited } from './rate-limit'

type Ctx = { params: Promise<{ slug?: string[] }> }
type H = (req: Request, ctx: Ctx) => Promise<Response>

const kirgan = (req: Request) => /(?:^|;\s*)payload-token=/.test(req.headers.get('cookie') ?? '') || req.headers.has('authorization')
const rad = (status: number, message: string) => Response.json({ errors: [{ message }] }, { status, headers: { 'Cache-Control': 'no-store' } })

/** Lokal ishlab chiqishda proksi yo‘q, hamma bitta “unknown” manzilda: u yerda sanalmaydi */
const kirishCheklangan = (req: Request) => {
  const ip = clientIp(req.headers)
  return !(ip === 'unknown' && process.env.NODE_ENV !== 'production') && rateLimited(ip, 'xodim-kirish')
}

/** Kirmagan odam REST orqali butun to‘plamni bitta og‘ir so‘rov bilan ko‘chira olmaydi: 100 tadan va bir pog‘ona bog‘lanish bilan */
export const ochiqOqish =
  (f: H): H =>
  (req, ctx) => {
    if (kirgan(req)) return f(req, ctx)
    const u = new URL(req.url)
    if (u.pathname.includes('/file/')) return f(req, ctx)
    const chek = (k: string, max: number) => {
      const n = Number(u.searchParams.get(k))
      if (u.searchParams.has(k) && !(n > 0 && n <= max) && !(k === 'depth' && n === 0)) u.searchParams.set(k, String(max))
    }
    chek('limit', 100)
    chek('depth', 1)
    if (u.searchParams.get('pagination') === 'false') u.searchParams.delete('pagination')
    return f(new Request(u, req), ctx)
  }

/** Kirish va parolni tiklash manzil bo‘yicha cheklanadi; kirmagan odamning katta fayli xotiraga olinmaydi */
export const ochiqYozish =
  (f: H): H =>
  async (req, ctx) => {
    const yol = ((await ctx.params).slug ?? []).join('/')
    if (/^users\/(login|forgot-password|reset-password|unlock)$/.test(yol) && kirishCheklangan(req)) return rad(429, 'Urinishlar ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    if (!kirgan(req) && !(Number(req.headers.get('content-length') ?? Infinity) <= 100_000)) return rad(401, 'Avval tizimga kiring.')
    return f(req, ctx)
  }
