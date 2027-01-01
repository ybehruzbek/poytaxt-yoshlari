'use server'

import { randomUUID } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { cookies, headers } from 'next/headers'
import { after } from 'next/server'
import { getFieldsToSign, jwtSign } from 'payload'

import { BOT_SESSIYA } from '@/collections/Users'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { tg } from '@/lib/tgchat/api'
import { initTekshir, menyuTugmasi, xodimTop } from '@/lib/tgchat/panel'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { str } from './guard'
import { panelYoli } from './panel-yoli'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const BAND: R = { ok: false, message: 'Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }

/** Bot ichida ochilgan panelga kirish: Telegram imzosi va bog‘langan hisob tekshiriladi, 2 soatlik oddiy sessiya ochiladi */
export async function tgPanelKirish(init: string, yolIn: string): Promise<R & { yol?: string }> {
  if (typeof init !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'xodim-kirish')) return BAND
  try {
    const tgId = await initTekshir(init)
    if (!tgId) return { ok: false, message: 'Kirish muddati tugagan. Oynani yoping va botdagi “Panel” tugmasini qayta bosing.' }
    const x = await xodimTop(tgId)
    if (!x) return { ok: false, message: 'Bu Telegram hisobi boshqaruv paneliga bog‘lanmagan. Panelga parol bilan kirib, “Hisobim” bo‘limida bog‘lang.' }
    const payload = await getPayloadClient()
    const { config } = payload.collections.users
    const user = (await payload.db.findOne({ collection: 'users', where: { id: { equals: x.id } } })) as never
    if (!user) return { ok: false, message: 'Hisob topilmadi.' }
    // sessiya raqamining o‘zi uning botda ochilganini bildiradi: alohida belgi yo‘q, parallel kirishda ham yo‘qolmaydi.
    // Hisob shu orada uzilgan bo‘lsa, sessiya ochilmaydi.
    const sid = BOT_SESSIYA + randomUUID()
    const tugash = new Date(Date.now() + config.auth.tokenExpiration * 1000).toISOString()
    const r = await (await drizzle()).execute(sql`INSERT INTO "users_sessions" ("_order", "_parent_id", "id", "created_at", "expires_at")
      SELECT COALESCE((SELECT max("_order") FROM "users_sessions" WHERE "_parent_id" = u."id"), 0) + 1, u."id", ${sid}, now(), ${tugash} FROM "users" u WHERE u."id" = ${x.id} AND u."tg_id" = ${tgId} RETURNING "id"`)
    if (!r.rows.length) return { ok: false, message: 'Bu Telegram hisobi boshqaruv paneliga bog‘lanmagan.' }
    const { token } = await jwtSign({ fieldsToSign: getFieldsToSign({ collectionConfig: config, email: x.email, sid, user }), secret: payload.secret, tokenExpiration: config.auth.tokenExpiration })
    ;(await cookies()).set(`${payload.config.cookiePrefix}-token`, token, { httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/', maxAge: config.auth.tokenExpiration })
    return { ok: true, message: '', yol: panelYoli(yolIn) }
  } catch (e) {
    logError('panel-telegram', e)
    return { ok: false, message: 'Kirib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Hisobni bog‘lash: joriy parol va botdan kelgan kod (tgToken) shart. Bitta Telegram — bitta xodim */
export async function telegramBogla(tokenIn: string, parolIn: string): Promise<R> {
  const user = await getUser()
  if (!user) return { ok: false, message: 'Qayta kiring.' }
  if (await telegramSessiya()) return { ok: false, message: 'Hisobni bog‘lash uchun panelga brauzerda parol bilan kiring.' }
  const payload = await getPayloadClient()
  try {
    const t = await tasdiqlangan(str(tokenIn, 40))
    if (!t) return { ok: false, message: 'Telegram hisobingizni qaytadan tasdiqlang.' }
    const band = await xodimTop(t.chat.chatId)
    if (band && band.id !== user.id) return { ok: false, message: 'Bu Telegram hisobi boshqa xodimga bog‘langan.' }
    if (rateLimited(String(user.id), 'xodim-parol')) return BAND
    try {
      await payload.login({ collection: 'users', data: { email: user.email, password: str(parolIn, 200) } })
    } catch {
      return { ok: false, message: 'Joriy parol noto‘g‘ri.' }
    }
    if (!(await t.ishlat())) return { ok: false, message: 'Bu tasdiq ishlatilgan. Qaytadan boshlang.' }
    const { chatId, username, name } = t.chat
    await payload.update({ collection: 'users', id: user.id, data: { tgId: chatId, tgName: username ? `@${username}` : (name ?? 'Telegram'), tgAt: new Date().toISOString() }, overrideAccess: true })
    after(async () => {
      await menyuTugmasi(chatId, true)
      await tg('sendMessage', { chat_id: chatId, text: 'Telegram hisobingiz boshqaruv paneliga bog‘landi.\n\nPanelni yozish maydoni yonidagi “Panel” tugmasi yoki /panel buyrug‘i bilan ochasiz. Yangi arizalar haqida xabar ham shu yerga keladi.\n\nBuni Siz qilmagan bo‘lsangiz, darhol administratorga ayting.' })
    })
    revalidatePath('/boshqaruv/hisob')
    return { ok: true, message: 'Telegram hisobi bog‘landi' }
  } catch (e) {
    logError('panel-telegram', e)
    return { ok: false, message: 'Bog‘lab bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Uzish: o‘zi yoki administrator. Shu xodimning hamma ochiq sessiyalari yopiladi (o‘zi brauzerda uzgan bo‘lsa, joriysi qoladi) */
export async function telegramUz(id?: number): Promise<R> {
  const user = await getUser()
  if (!user) return { ok: false, message: 'Qayta kiring.' }
  const kim = id ?? user.id
  if (!Number.isSafeInteger(kim) || (kim !== user.id && user.role !== 'admin')) return { ok: false, message: await ruxsatYoq() }
  const botda = await telegramSessiya()
  if (botda && kim !== user.id) return { ok: false, message: 'Boshqa xodim hisobini uzish uchun panelga brauzerda parol bilan kiring.' }
  try {
    const payload = await getPayloadClient()
    const x = (await payload.findByID({ collection: 'users', id: kim, depth: 0, overrideAccess: true })) as unknown as { tgId?: string | null; sessions?: { id: string }[] }
    const joriy = kim === user.id && !botda ? (user as unknown as { _sid?: string })._sid : undefined
    await payload.update({ collection: 'users', id: kim, data: { tgId: null, tgName: null, tgAt: null, sessions: (x.sessions ?? []).filter((s) => s.id === joriy) } as never, overrideAccess: true })
    const { tgId } = x
    if (tgId) after(() => menyuTugmasi(tgId, false).catch((e) => logError('panel-telegram', e)))
    revalidatePath('/boshqaruv', 'layout')
    return { ok: true, message: 'Telegram hisobi uzildi. Bot orqali kirish yopildi' }
  } catch (e) {
    logError('panel-telegram', e)
    return { ok: false, message: 'Uzib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Yangi arizalar haqidagi shaxsiy xabarlarni yoqish yoki o‘chirish */
export async function telegramXabar(yoq: boolean): Promise<R> {
  const user = await getUser()
  if (!user || typeof yoq !== 'boolean') return { ok: false, message: 'Qayta kiring.' }
  await (await getPayloadClient()).update({ collection: 'users', id: user.id, data: { tgXabar: yoq }, overrideAccess: true })
  revalidatePath('/boshqaruv/hisob')
  return { ok: true, message: yoq ? 'Xabarlar yoqildi' : 'Xabarlar o‘chirildi' }
}
