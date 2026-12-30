'use server'

import { headers } from 'next/headers'

import { sessiyaEgasi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { tg, TgXato } from '@/lib/tgchat/api'
import { db } from '@/lib/tgchat/yozish'

/** Kabinetdagi fayl manzillari. Boshqa manzil so‘ralmaydi: server o‘zining ichki sahifalarini begona uchun ochib bermaydi */
const YOL = /^\/api\/(guvohnoma\/[\w-]{20,64}\/[\w-]{1,30}\.(pdf|jpg|png|webp)|kabinet\/(portfolio|qr|yutuq\/\d{1,9}|ariza\/\d{1,9}\/[0-2]|suhbat\/(yetakchi|kengash)\/\d{1,9})|yetakchi\/fayl\/\d{1,9}|ijro\/(murojaat|qadam)\/\d{1,9})$/
/** Manzildan keyin faqat shu sozlamalar bo‘ladi: til, yuklash va rasm nusxasi */
const SOZ = /^(\?(til=ru|yuklash|v=[\w.:%-]{1,40})(&(til=ru|yuklash|v=[\w.:%-]{1,40})){0,2})?$/
const MAX = 45 * 1024 * 1024

/**
 * Telegram ichidagi oyna fayl yuklab ololmaydi, tashqi brauzerda esa sessiya yo‘q. Shuning uchun fayl odamning o‘z suhbatiga yuboriladi.
 * Ruxsat fayl manzilining o‘zida tekshiriladi: so‘rov shu odamning cookie’si bilan ketadi, qabul qiluvchi ham sessiyadan olinadi.
 */
export async function faylBotga(yol: string): Promise<{ ok: boolean; message: string }> {
  if (typeof yol !== 'string' || !YOL.test(yol.split('?')[0]) || !SOZ.test(yol.slice(yol.split('?')[0].length))) return { ok: false, message: 'Bu faylni yuborib bo‘lmaydi.' }
  try {
    const y = /^\/api\/(yetakchi|ijro|kabinet\/ariza)\//.test(yol) ? await sessiyaEgasi() : null
    const egasi = y ? y.tgChat : ((await kabinetChat())?.id ?? (await sessiyaEgasi())?.tgChat)
    const chat = typeof egasi === 'number' ? await (await db()).findByID({ collection: 'tg-chats', id: egasi, depth: 0, overrideAccess: true, disableErrors: true }) : egasi
    if (!chat || typeof chat !== 'object') return { ok: false, message: 'Kabinetga qayta kiring.' }
    if (rateLimited(`fayl|${chat.id}`, 'yutuq')) return { ok: false, message: 'Birozdan keyin qayta urinib ko‘ring.' }
    const r = await fetch(`http://127.0.0.1:${process.env.PORT || 3000}${yol}`, { headers: { cookie: (await headers()).get('cookie') ?? '' }, redirect: 'error', cache: 'no-store', signal: AbortSignal.timeout(40_000) })
    if (!r.ok || Number(r.headers.get('content-length') ?? 0) > MAX) return { ok: false, message: 'Fayl ochilmadi. Birozdan keyin qayta urinib ko‘ring.' }
    const tur = r.headers.get('content-type') ?? 'application/octet-stream'
    const x = r.headers.get('content-disposition') ?? ''
    const nom = decodeURIComponent(/filename\*=UTF-8''([^;]+)/.exec(x)?.[1] ?? /filename="?([^";]+)/.exec(x)?.[1] ?? '') || `${yol.split('?')[0].split('/').at(-1)!.replace(/[^\w.]+/g, '-')}${tur.startsWith('image/') && !/\.\w+$/.test(yol.split('?')[0]) ? '.jpg' : ''}`
    const fd = new FormData()
    fd.set('chat_id', chat.chatId)
    fd.set('document', new Blob([await r.arrayBuffer()], { type: tur }), nom)
    await tg('sendDocument', fd, 60_000)
    return { ok: true, message: 'Fayl botdagi suhbatingizga yuborildi.' }
  } catch (e) {
    if (e instanceof TgXato && e.kod === 403) return { ok: false, message: 'Botni blokdan chiqaring, shunda faylni yubora olamiz.' }
    logError('kabinet-fayl', e)
    return { ok: false, message: 'Faylni yuborib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}
