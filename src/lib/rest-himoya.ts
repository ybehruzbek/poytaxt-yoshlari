import 'server-only'

import config from '@payload-config'
import { getPayload } from 'payload'

import { BOT_SESSIYA } from '@/collections/Users'

import { kirildi, kirishSorovi, urinish } from './kirish-hisobi'
import { clientIp, rateLimited } from './rate-limit'

type Ctx = { params: Promise<{ slug?: string[] }> }
type H = (req: Request, ctx: Ctx) => Promise<Response>

/** Token borligi yetmaydi, haqiqiyligi tekshiriladi: soxta cookie bilan cheklovdan o‘tib bo‘lmaydi */
const kim = async (req: Request): Promise<{ _sid?: string } | null> => {
  if (!/(?:^|;\s*)payload-token=/.test(req.headers.get('cookie') ?? '') && !req.headers.has('authorization')) return null
  return (await (await getPayload({ config })).auth({ headers: req.headers })).user as { _sid?: string } | null
}
const kirgan = async (req: Request) => !!(await kim(req))
/**
 * Bot ichida (parolsiz) ochilgan sessiya: panel amallaridagi `parolsiz()` qoidasi REST orqali ham amal qiladi, ya’ni o‘chirish va
 * shaxsiy ma’lumotli ro‘yxatni ko‘chirish yopiq. Alohida faylni ochish mumkin.
 */
const parolsizKirgan = async (req: Request) => !!(await kim(req))?._sid?.startsWith(BOT_SESSIYA)
const SHAXSIY = /^(memberships|officers|volunteers|appeals|achievements|level-requests|leader-|anketa|users|xodim-jurnali|tg-|membership-photos|appeal-files|meet)/i
const PAROL = 'Bu amal uchun panelga brauzerda parol bilan kiring.'
/** POST orqali yuborilgan o‘qish so‘rovi (Payload shunday ruxsat beradi): kirmagan odamga kerak emas */
const yashirinOqish = (req: Request) => req.headers.has('x-payload-http-method-override') || req.headers.has('x-http-method-override')
const rad = (status: number, message: string) => Response.json({ errors: [{ message }] }, { status, headers: { 'Cache-Control': 'no-store' } })

/** Muvaffaqiyatsiz kirishga javob shundan tez kelmaydi, ms */
const KIRISH_JAVOBI = 700

/** Lokal ishlab chiqishda proksi yo‘q, hamma bitta “unknown” manzilda: u yerda sanalmaydi */
const kirishCheklangan = (req: Request) => {
  const ip = clientIp(req.headers)
  return !(ip === 'unknown' && process.env.NODE_ENV !== 'production') && rateLimited(ip, 'xodim-kirish')
}

/** Kirmagan odam REST orqali butun to‘plamni bitta og‘ir so‘rov bilan ko‘chira olmaydi: 100 tadan va bir pog‘ona bog‘lanish bilan */
export const ochiqOqish =
  (f: H): H =>
  async (req, ctx) => {
    const u = new URL(req.url)
    if (u.pathname.includes('/file/')) return f(req, ctx)
    const yol = ((await ctx.params).slug ?? []).filter(Boolean).join('/')
    if (SHAXSIY.test(yol) && yol !== 'users/me' && (await parolsizKirgan(req))) return rad(403, PAROL)
    if (await kirgan(req)) return f(req, ctx)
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
    const yol = ((await ctx.params).slug ?? []).filter(Boolean).join('/')
    if (/^users\/(login|forgot-password|reset-password|unlock)$/i.test(yol) && kirishCheklangan(req)) return rad(429, 'Urinishlar ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    if (yashirinOqish(req) && (await parolsizKirgan(req))) return rad(403, PAROL)
    const katta = !(Number(req.headers.get('content-length') ?? Infinity) <= 100_000)
    if ((katta || yashirinOqish(req)) && !(await kirgan(req))) return rad(401, 'Avval tizimga kiring.')
    if (!/^users\/login$/i.test(yol)) return f(req, ctx)
    const boshi = Date.now()
    const ip = clientIp(req.headers)
    const s = await kirishSorovi(req)
    if (!s) return rad(400, 'Noto‘g‘ri so‘rov.')
    const { pochta } = s
    const xodim = (await (await getPayload({ config })).count({ collection: 'users', where: { email: { equals: pochta } }, overrideAccess: true })).totalDocs > 0
    if (!urinish(pochta, ip, xodim)) return rad(429, 'Urinishlar ko‘p. Panelni Telegram bot orqali oching yoki keyinroq qayta urinib ko‘ring.')
    const r = await f(s.req, ctx)
    if (r.ok) kirildi(pochta, ip)
    if (r.status !== 401) return r
    // pochta bazada yo‘q, parol xato yoki hisob yopiq: javob ham, uning vaqti ham bir xil, pochta borligini bilib bo‘lmaydi
    await new Promise((ok) => setTimeout(ok, Math.max(0, KIRISH_JAVOBI - (Date.now() - boshi))))
    return rad(401, 'Elektron pochta yoki parol noto‘g‘ri.')
  }

/** O‘chirish faqat parol bilan kirilganda; kimga ruxsat borligini to‘plamning o‘zi tekshiradi */
export const ochirish =
  (f: H): H =>
  async (req, ctx) =>
    (await parolsizKirgan(req)) ? rad(403, PAROL) : f(req, ctx)
