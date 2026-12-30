import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'

import { TgXato } from './api'
import { BLOK_QOIDA } from './blok-matn'
import { db, drizzle } from './yozish'

/**
 * Odam botni blokladi. Bot bu qoidani aytgan bo‘lsa (/start), a’zolik guvohnomasi bekor qilinadi. Avval ham shu sababli guvohnomasi bekor qilinib, ogohlantirilgan bo‘lsa (`blokSoni` = 1), yangi
 * a’zolik guvohnomasi ham bekor qilinadi va qayta berilmaydi (`blokSoni` = 2). Xodim guvohnomani panelda tiklasa, sanoq bittaga qaytadi.
 */
export async function blokBelgila(chat: { id: number } | { chatId: string }): Promise<void> {
  const qaysi = 'id' in chat ? sql`"id" = ${chat.id}` : sql`"chat_id" = ${chat.chatId}`
  const l = await (await drizzle()).transaction(async (tx) => {
    const c = (await tx.execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE ${qaysi} RETURNING "id", "blok_soni"`)).rows[0]
    const soni = Number(c?.blok_soni ?? 0)
    if (!c || soni > 1) return []
    // birinchi marta: faqat bot buni oldindan aytgan odamniki bekor qilinadi, u ogohlantirish bilan qayta olishi mumkin
    if (!soni && !(await tx.execute(sql`SELECT 1 FROM "tg_messages" WHERE "chat_id" = ${Number(c.id)} AND "dir" = 'out' AND "text" LIKE ${`%${BLOK_QOIDA.slice(-60)}%`} LIMIT 1`)).rows.length) return []
    const m = await tx.execute(sql`UPDATE "memberships" SET "cert_revoked_at" = now(), "cert_reissue" = ${!soni}, "updated_at" = now()
      WHERE "tg_chat_id" = ${Number(c.id)} AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL RETURNING "id"`)
    if (m.rows.length) await tx.execute(sql`UPDATE "tg_chats" SET "blok_soni" = ${soni + 1} WHERE "id" = ${Number(c.id)}`)
    return m.rows.map((x) => ({ id: x.id, soni }))
  })
  for (const m of l)
    await (await db())
      .create({ collection: 'xodim-jurnali', data: { tur: 'memberships', yozuv: Number(m.id), amal: 'Guvohnoma bekor qilindi', izoh: m.soni ? 'A’zo ogohlantirilganidan keyin botni yana bloklagan: guvohnoma qayta berilmaydi' : 'A’zo botni bloklagan. Ogohlantirish bilan qayta olishi mumkin', kim: 'Tizim' }, overrideAccess: true })
      .catch((e) => logError('xodim-jurnali', e))
}

/** Xabar yuborishda kelgan xato: odam botni bloklagan bo‘lsa belgilanadi. O‘chirilgan Telegram hisobi bloklash emas, faqat xabar bormaydi */
export async function blokXatosi(chat: number, e: unknown): Promise<void> {
  if (!(e instanceof TgXato) || e.kod !== 403) return
  if (/blocked by the user/i.test(e.message)) return blokBelgila({ id: chat })
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE "id" = ${chat}`)
}
