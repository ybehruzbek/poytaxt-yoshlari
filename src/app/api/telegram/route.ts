import { timingSafeEqual } from 'node:crypto'

import { logError } from '@/lib/log-error'
import { botYoqilgan } from '@/lib/tgchat/api'
import { kelgan, type Update } from '@/lib/tgchat/kelgan'
import { webhookSiri } from '@/lib/tgchat/ulash'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

/** Saytdagi shakllar uchun: Telegram orqali tasdiqlash ishlayaptimi */
export const GET = () => Response.json({ yoqilgan: botYoqilgan() }, { headers: { 'Cache-Control': 'no-store' } })

/** Telegram webhook’i: faqat maxfiy sarlavhasi to‘g‘ri so‘rov qabul qilinadi */
export async function POST(req: Request) {
  const s = Buffer.from(req.headers.get('x-telegram-bot-api-secret-token') ?? '')
  const k = Buffer.from(webhookSiri())
  if (!botYoqilgan() || !process.env.PAYLOAD_SECRET || s.length !== k.length || !timingSafeEqual(s, k)) return new Response(null, { status: 404 })
  let u: Update
  try {
    u = (await req.json()) as Update
  } catch {
    return new Response(null, { status: 400 })
  }
  try {
    await kelgan(u)
    return new Response(null)
  } catch (e) {
    logError('telegram-kelgan', e)
    return new Response(null, { status: 500 }) // Telegram qayta yuboradi; takror xabar ikki marta yozilmaydi
  }
}
