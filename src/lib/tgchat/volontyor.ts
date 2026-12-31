import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'

import { botYoqilgan } from './api'
import { guruhHavolasi } from './guruh'
import { db, drizzle, matnYubor } from './yozish'

const MATN =
  'Tabriklaymiz! Volontyorlikka arizangiz ma’qullandi, Siz Kengash volontyorlari safiga qabul qilindingiz.\n\nVolontyorlarning yopiq guruhiga qo‘shilish uchun pastdagi tugmani bosing va so‘rov yuboring. So‘rov avtomatik tasdiqlanadi. Guruhga faqat shu Telegram hisobingiz bilan kirishingiz mumkin.'

/** Qabul qilingan volontyorga xabar va guruh havolasi. `qayta` bo‘lmasa, bir marta yuboriladi. Javob xodimga ko‘rsatiladi. */
export async function volontyorgaXabar(id: number, qayta = false): Promise<{ ok: boolean; message: string }> {
  if (!botYoqilgan()) return { ok: false, message: 'Telegram bot ulanmagan, xabar yuborilmadi.' }
  const v = await (await db()).findByID({ collection: 'volunteers', id, depth: 1, overrideAccess: true, disableErrors: true })
  if (v?.status !== 'qabul') return { ok: false, message: 'Xabar faqat ro‘yxatga kiritilgan volontyorga yuboriladi.' }
  if (v.certRevokedAt) return { ok: false, message: 'Volontyorning guvohnomasi bekor qilingan, guruhga taklif yuborilmaydi.' }
  const chat = v.tgChat && typeof v.tgChat === 'object' ? v.tgChat : null
  if (!chat) return { ok: false, message: 'Bu arizada Telegram tasdiqlanmagan. Volontyorga telefon orqali xabar bering.' }
  if (chat.blocked) return { ok: false, message: 'Volontyor botni bloklagan. Unga telefon orqali xabar bering.' }
  const url = await guruhHavolasi()
  if (!url) return { ok: false, message: 'Volontyorlar guruhi ulanmagan, xabar yuborilmadi. Avval guruhni ulang.' }
  const d = await drizzle()
  // tugma ikki marta bosilsa ham bitta xabar boradi
  const band = await d.execute(sql`UPDATE "volunteers" SET "invited_at" = now() WHERE "id" = ${id} AND (${qayta}::boolean OR "invited_at" IS NULL) RETURNING "id"`)
  if (!band.rows.length) return { ok: true, message: 'Xabar avval yuborilgan.' }
  try {
    await matnYubor(chat, MATN, undefined, [{ text: 'Guruhga qo‘shilish', url }])
    return { ok: true, message: 'Volontyorga Telegram orqali xabar yuborildi.' }
  } catch (e) {
    logError('telegram-volontyor', e)
    await d.execute(sql`UPDATE "volunteers" SET "invited_at" = NULL WHERE "id" = ${id}`).catch(() => null)
    return { ok: false, message: 'Telegram xabari yuborilmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}
