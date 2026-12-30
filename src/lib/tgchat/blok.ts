import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'

import { TgXato } from './api'
import { db, drizzle } from './yozish'

/**
 * Odam botni blokladi. Avval ham shu sababli guvohnomasi bekor qilinib, ogohlantirilgan bo‘lsa (`blokSoni` = 1), yangi
 * a’zolik guvohnomasi ham bekor qilinadi va qayta berilmaydi (`blokSoni` = 2). Xodim guvohnomani panelda tiklasa, sanoq bittaga qaytadi.
 */
export async function blokBelgila(chat: { id: number } | { chatId: string }): Promise<void> {
  const qaysi = 'id' in chat ? sql`"id" = ${chat.id}` : sql`"chat_id" = ${chat.chatId}`
  const l = await (await drizzle()).transaction(async (tx) => {
    const c = (await tx.execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE ${qaysi} RETURNING "id", "blok_soni"`)).rows[0]
    if (Number(c?.blok_soni) !== 1) return []
    const m = await tx.execute(sql`UPDATE "memberships" SET "cert_revoked_at" = now(), "cert_reissue" = false, "updated_at" = now()
      WHERE "tg_chat_id" = ${Number(c.id)} AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL RETURNING "id"`)
    if (m.rows.length) await tx.execute(sql`UPDATE "tg_chats" SET "blok_soni" = 2 WHERE "id" = ${Number(c.id)}`)
    return m.rows
  })
  for (const m of l)
    await (await db())
      .create({ collection: 'xodim-jurnali', data: { tur: 'memberships', yozuv: Number(m.id), amal: 'Guvohnoma bekor qilindi', izoh: 'A’zo ogohlantirilganidan keyin botni yana bloklagan: guvohnoma qayta berilmaydi', kim: 'Tizim' }, overrideAccess: true })
      .catch((e) => logError('xodim-jurnali', e))
}

/** Xabar yuborishda kelgan xato: odam botni bloklagan bo‘lsa belgilanadi. O‘chirilgan Telegram hisobi bloklash emas, faqat xabar bormaydi */
export async function blokXatosi(chat: number, e: unknown): Promise<void> {
  if (!(e instanceof TgXato) || e.kod !== 403) return
  if (/blocked by the user/i.test(e.message)) return blokBelgila({ id: chat })
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE "id" = ${chat}`)
}
