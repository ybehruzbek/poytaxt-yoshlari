import 'server-only'

import { randomUUID } from 'node:crypto'

import config from '@payload-config'
import { getPayload } from 'payload'

import { BOT_SESSIYA } from '@/collections/Users'

import { sessiyaOch } from './boshqaruv/sessiya-och'
import { type IkkiXodim, kodOch, kodTekshir, qurilmaCookie } from './ikki-bosqich'
import { kirildi, kirishSorovi, urinish } from './kirish-hisobi'
import { logError } from './log-error'
import { clientIp, rateLimited } from './rate-limit'
import { tg } from './tgchat/api'
import { drizzle } from './tgchat/yozish'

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
const SHAXSIY = /^(memberships|officers|volunteers|appeals|achievements|level-requests|leader-|anketa|users|xodim-jurnali|tg-|membership-photos|appeal-files|meet|student-org|org-logos)/i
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

const ikkiKerak = async (r: Response) => ((await r.clone().json().catch(() => null)) as { errors?: { data?: { ikki?: boolean } }[] } | null)?.errors?.[0]?.data?.ikki === true
const xodimOl = async (where: Record<string, { equals: string | number }>) => (await (await getPayload({ config })).db.findOne({ collection: 'users', where })) as unknown as IkkiXodim | null

/** Parol to‘g‘ri, hisobda ikki bosqichli kirish yoqilgan: kod Telegramga boradi. Eski panel (/admin) kod so‘ray olmaydi, unga yo‘l aytiladi */
async function kodYubor(pochta: string, req: Request): Promise<Response> {
  const x = await xodimOl({ email: { equals: pochta } })
  if (!x?.tgId || !/^application\/json/i.test(req.headers.get('content-type') ?? '')) return rad(403, 'Bu hisobda ikki bosqichli kirish yoqilgan. Panelga yoshkent.uz/boshqaruv manzili orqali kiring.')
  if (rateLimited(String(x.id), 'xodim-kod')) return rad(429, 'Kod ko‘p marta so‘raldi. 10 daqiqadan keyin qayta urinib ko‘ring.')
  const { id, kod } = kodOch(x.id)
  const yuborildi = await tg('sendMessage', { chat_id: x.tgId, parse_mode: 'HTML', text: `Boshqaruv paneliga kirish kodi: <code>${kod}</code>\n\nKod 5 daqiqa amal qiladi, uni hech kimga aytmang.\n\nHozir panelga Siz kirmayotgan bo‘lsangiz, parolingizni boshqa odam biladi: uni darhol almashtiring.` }, 8_000).then(
    () => true,
    (e) => (logError('ikki-bosqich', e), false),
  )
  return Response.json({ errors: [{ message: 'Telegramingizga kelgan kodni kiriting.' }], ikki: { id, yuborildi } }, { status: 403, headers: { 'Cache-Control': 'no-store' } })
}

/** Ikkinchi bosqich: kod to‘g‘ri bo‘lsa, sessiya ochiladi */
async function kodBilan(req: Request): Promise<Response> {
  const d = (await req.json().catch(() => null)) as { id?: unknown; kod?: unknown; eslab?: unknown } | null
  if (typeof d?.id !== 'string' || typeof d.kod !== 'string' || d.id.length > 60 || d.kod.length > 40) return rad(400, 'Noto‘g‘ri so‘rov.')
  const k = await kodTekshir(await drizzle(), d.id, d.kod)
  if (k === 'xato') return rad(401, 'Kod noto‘g‘ri. Tekshirib, qayta yozing.')
  const x = k === 'tugadi' ? null : await xodimOl({ id: { equals: k.xodim } })
  const s = x?.tgId ? await sessiyaOch(x.id, x.tgId, randomUUID()) : null
  if (k === 'tugadi' || !x?.tgId || !s) return rad(410, 'Kodning muddati tugadi yoki u ko‘p marta noto‘g‘ri yozildi. Parolni qaytadan kiriting.')
  kirildi(x.email, clientIp(req.headers))
  if (k.zaxira) await tg('sendMessage', { chat_id: x.tgId, text: `Boshqaruv paneliga zaxira kod bilan kirildi. Qolgan zaxira kodlar soni: ${x.tgIkki?.zaxira.length ?? 0}.\n\nBuni Siz qilmagan bo‘lsangiz, darhol parolingizni almashtiring.` }, 8_000).catch((e) => logError('ikki-bosqich', e))
  const h = new Headers({ 'Cache-Control': 'no-store' })
  h.append('Set-Cookie', `${s.nom}=${s.token}; Path=/; Max-Age=${s.soniya}; HttpOnly; SameSite=Lax${process.env.NODE_ENV === 'production' ? '; Secure' : ''}`)
  if (d.eslab === true) h.append('Set-Cookie', qurilmaCookie((await getPayload({ config })).secret, x))
  return Response.json({ ok: true }, { headers: h })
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
    if (/^users\/(login|login-tasdiq|forgot-password|reset-password|unlock)$/i.test(yol) && kirishCheklangan(req)) return rad(429, 'Urinishlar ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    // Parolni administrator beradi. Pochta orqali tiklash ochiq tursa, ikki bosqichli kirishni chetlab o‘tish mumkin bo‘lardi
    if (/^users\/(forgot|reset)-password$/i.test(yol)) return rad(403, 'Parolni administrator beradi. Unga murojaat qiling.')
    if (yashirinOqish(req) && (await parolsizKirgan(req))) return rad(403, PAROL)
    const katta = !(Number(req.headers.get('content-length') ?? Infinity) <= 100_000)
    if ((katta || yashirinOqish(req)) && !(await kirgan(req))) return rad(401, 'Avval tizimga kiring.')
    if (/^users\/login-tasdiq$/i.test(yol)) return kodBilan(req)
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
    if (r.status === 403 && (await ikkiKerak(r))) return kodYubor(pochta, req)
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
