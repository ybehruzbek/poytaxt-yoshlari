'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { zaxiraYasa } from '@/lib/ikki-bosqich'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { tg } from '@/lib/tgchat/api'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { str } from './guard'

type R = { ok: boolean; message: string; kodlar?: string[] }

/** Hisob egasi va joriy paroli tekshiriladi. Tekshiruv uchun ochilgan qo‘shimcha sessiya darhol o‘chiriladi */
async function egasi(parol: unknown): Promise<{ id: number; tgId: string | null } | string> {
  const user = await getUser()
  if (!user) return 'Qayta kiring.'
  if (await telegramSessiya()) return 'Bu sozlamani o‘zgartirish uchun panelga brauzerda parol bilan kiring.'
  if (rateLimited(String(user.id), 'xodim-parol')) return 'Urinishlar soni ko‘p. 10 daqiqadan keyin qayta urinib ko‘ring.'
  try {
    const r = await (await getPayloadClient()).login({ collection: 'users', data: { email: user.email, password: str(parol, 200) } })
    const sid = r.token ? (JSON.parse(Buffer.from(r.token.split('.')[1], 'base64url').toString()) as { sid?: string }).sid : undefined
    if (sid) await (await drizzle()).execute(sql`DELETE FROM "users_sessions" WHERE "id" = ${sid}`)
  } catch {
    return 'Joriy parol noto‘g‘ri.'
  }
  return { id: user.id, tgId: user.tgId ?? null }
}

/** Yoqish yoki zaxira kodlarni yangilash: eski zaxira kodlar va eslab qolingan qurilmalar bekor bo‘ladi */
export async function ikkiYoq(parol: string): Promise<R> {
  try {
    const x = await egasi(parol)
    if (typeof x === 'string') return { ok: false, message: x }
    if (!x.tgId) return { ok: false, message: 'Avval Telegram hisobingizni bog‘lang.' }
    // xabar yetib bormaydigan hisobda yoqilmaydi: aks holda xodim keyingi safar kod ololmaydi
    try {
      await tg('sendMessage', { chat_id: x.tgId, text: 'Boshqaruv paneli uchun ikki bosqichli kirish yoqilmoqda. Endi parol bilan kirganda kod shu yerga keladi.\n\nBuni Siz qilmagan bo‘lsangiz, darhol parolingizni almashtiring.' })
    } catch (e) {
      logError('ikki-bosqich', e)
      return { ok: false, message: 'Telegramingizga xabar yuborib bo‘lmadi. Botni bloklamaganingizni tekshirib, qayta urinib ko‘ring.' }
    }
    const { kodlar, xeshlar } = zaxiraYasa(x.id)
    const r = await (await drizzle()).execute(sql`UPDATE "users" SET "tg_ikki" = ${JSON.stringify({ at: new Date().toISOString(), zaxira: xeshlar })}::jsonb WHERE "id" = ${x.id} AND "tg_id" = ${x.tgId} RETURNING "id"`)
    if (!r.rows.length) return { ok: false, message: 'Avval Telegram hisobingizni bog‘lang.' }
    revalidatePath('/boshqaruv', 'layout')
    return { ok: true, message: 'Ikki bosqichli kirish yoqildi', kodlar }
  } catch (e) {
    logError('ikki-bosqich', e)
    return { ok: false, message: 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

export async function ikkiOchir(parol: string): Promise<R> {
  try {
    const x = await egasi(parol)
    if (typeof x === 'string') return { ok: false, message: x }
    await (await drizzle()).execute(sql`UPDATE "users" SET "tg_ikki" = NULL WHERE "id" = ${x.id}`)
    if (x.tgId) await tg('sendMessage', { chat_id: x.tgId, text: 'Boshqaruv paneli uchun ikki bosqichli kirish o‘chirildi. Buni Siz qilmagan bo‘lsangiz, darhol parolingizni almashtiring.' }).catch((e) => logError('ikki-bosqich', e))
    revalidatePath('/boshqaruv', 'layout')
    return { ok: true, message: 'Ikki bosqichli kirish o‘chirildi' }
  } catch (e) {
    logError('ikki-bosqich', e)
    return { ok: false, message: 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}
