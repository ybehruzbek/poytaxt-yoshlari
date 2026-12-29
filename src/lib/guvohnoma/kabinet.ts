import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { shifrla } from '@/lib/maxfiy'
import { SITE } from '@/lib/seo'
import { botYoqilgan, tg } from '@/lib/tgchat/api'
import { kabinetMenyusi } from '@/lib/tgchat/yetakchim'
import { drizzle } from '@/lib/tgchat/yozish'

import { parolXesh, yangiParol } from './kabinet-parol'
import { amaldagi, yetakchiById } from './rahbar'

export type Kirish = { login: string; parol: string; manzil: string; telegram: boolean }

/** Kirish xesh bilan tekshiriladi, shifrlangan nusxa faqat administratorga ko‘rsatish uchun. Xato urinishlar hisobi yangidan boshlanadi. */
export async function parolYoz(id: number, parol: string, ozi: boolean): Promise<void> {
  await (await drizzle()).execute(sql`UPDATE "officers" SET "kabinet_hash" = ${await parolXesh(parol)}, "kabinet_secret" = ${shifrla(parol, `officer:${id}`)}, "kabinet_ozi" = ${ozi}, "kabinet_xato" = 0, "kabinet_xato_at" = NULL, "kabinet_at" = now() WHERE "id" = ${id}`)
}

const KUNLIK_XATO = 1000
/**
 * Urinish parolni solishtirishdan OLDIN va bitta amal bilan sanaladi. Sutkada 1000 ta xatodan keyin parol bilan kirish yopiladi,
 * Telegram orqali kirish ochiq qoladi: egasi bloklanib qolmaydi. Hisob bazada: server qayta ishga tushsa ham saqlanadi.
 */
export async function urinishBormi(id: number): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET
      "kabinet_xato" = CASE WHEN "kabinet_xato_at" > now() - interval '1 day' THEN COALESCE("kabinet_xato", 0) + 1 ELSE 1 END,
      "kabinet_xato_at" = CASE WHEN "kabinet_xato_at" > now() - interval '1 day' THEN "kabinet_xato_at" ELSE now() END
    WHERE "id" = ${id} AND ("kabinet_xato_at" IS NULL OR "kabinet_xato_at" <= now() - interval '1 day' OR COALESCE("kabinet_xato", 0) < ${KUNLIK_XATO}) RETURNING "id"`)
  return r.rows.length > 0
}
export const urinishTozala = async (id: number) => void (await (await drizzle()).execute(sql`UPDATE "officers" SET "kabinet_xato" = 0, "kabinet_xato_at" = NULL WHERE "id" = ${id}`))

/**
 * Yetakchiga yangi parol: eskisi va ochiq turgan kabinetlari shu zahoti bekor bo‘ladi. Parol panel yozishmalariga
 * yozilmaydi: administratorga qaytariladi va yetakchining o‘z Telegramiga yuboriladi.
 */
export async function kabinetBer(id: number): Promise<Kirish | null> {
  const m = await yetakchiById(id)
  if (!m?.certNo || !amaldagi(m)) return null
  const parol = yangiParol()
  await parolYoz(id, parol, false)
  const manzil = `${SITE}/uz/yetakchi`
  const chat = m.tgChat && typeof m.tgChat === 'object' && !m.tgChat.blocked ? m.tgChat : null
  let telegram = false
  if (chat && botYoqilgan())
    try {
      await tg('sendMessage', {
        chat_id: chat.chatId,
        parse_mode: 'HTML',
        text: `Yoshlar yetakchisi kabinetingiz ochildi. A’zolaringiz, murojaatlar va koordinatorlar shu yerda.\n\nTelegramdan chiqmasdan ochish: yozish maydoni yonidagi “Kabinet” tugmasi yoki /yetakchim buyrug‘i, parol so‘ralmaydi.\n\nKompyuterda ochish: ${manzil}\nLogin: <code>${m.certNo}</code>\nParol: <code>${parol}</code>\n\nKirganingizdan so‘ng o‘zingizga qulay parol qo‘ying va uni hech kimga bermang. Unutsangiz, kabinetga Telegram orqali ham kira olasiz.`,
      })
      telegram = true
      await kabinetMenyusi(chat.chatId)
    } catch (e) {
      logError('kabinet-parol', e)
    }
  return { login: m.certNo, parol, manzil, telegram }
}
