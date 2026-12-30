import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { TgXato } from '@/lib/tgchat/api'
import { blokBelgila, blokXatosi } from '@/lib/tgchat/blok'
import { drizzle } from '@/lib/tgchat/yozish'

const TEL = '+998900008833'
describe('botni bloklaganlar: birinchisida ogohlantirish, ikkinchisida guvohnoma qayta berilmaydi', () => {
  let chat = 0
  const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
  const holat = async () => (await q(sql`SELECT c."blocked", c."blok_soni"::int AS soni, m."cert_revoked_at" IS NOT NULL AS bekor, m."cert_reissue" AS qayta FROM "tg_chats" c JOIN "memberships" m ON m."tg_chat_id" = c."id" WHERE c."id" = ${chat}`))[0]
  const toz = async () => {
    await q(sql`DELETE FROM "xodim_jurnali" WHERE "tur" = 'memberships' AND "yozuv" IN (SELECT "id" FROM "memberships" WHERE "phone" = ${TEL})`)
    await q(sql`DELETE FROM "memberships" WHERE "phone" = ${TEL}`)
    await q(sql`DELETE FROM "tg_chats" WHERE "phone" = ${TEL}`)
  }
  beforeAll(async () => {
    await toz()
    chat = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "phone") VALUES ('990008833', ${TEL}) RETURNING "id"`))[0].id)
    await q(sql`INSERT INTO "memberships" ("status", "name", "last_name", "first_name", "birth_date", "birth_year", "phone", "place", "cert_no", "cert_valid_until", "tg_chat_id")
      VALUES ('qabul', 'Blokova Sinov', 'Blokova', 'Sinov', '2005-05-05', 2005, ${TEL}, 'Sinov universiteti', '2026-99933', '2036-05-04', ${chat})`)
  })
  afterAll(toz)
  it('ogohlantirilmagan odam bloklasa, guvohnomasiga tegilmaydi', async () => {
    await blokBelgila({ chatId: '990008833' })
    expect(await holat()).toMatchObject({ blocked: true, soni: 0, bekor: false })
  })
  it('o‘chirilgan Telegram hisobi bloklash hisoblanmaydi', async () => {
    await q(sql`UPDATE "tg_chats" SET "blocked" = false, "blok_soni" = 1 WHERE "id" = ${chat}`)
    await blokXatosi(chat, new TgXato(403, 'Forbidden: user is deactivated'))
    expect(await holat()).toMatchObject({ blocked: true, soni: 1, bekor: false })
    await blokXatosi(chat, new TgXato(429, 'Too Many Requests'))
    expect(await holat()).toMatchObject({ soni: 1, bekor: false })
  })
  it('ogohlantirilgan odam yana bloklasa, guvohnoma bekor bo‘ladi va qayta berilmaydi', async () => {
    await Promise.all([blokXatosi(chat, new TgXato(403, 'Forbidden: bot was blocked by the user')), blokBelgila({ id: chat })])
    expect(await holat()).toMatchObject({ blocked: true, soni: 2, bekor: true, qayta: false })
    expect(await q(sql`SELECT 1 FROM "xodim_jurnali" WHERE "tur" = 'memberships' AND "yozuv" IN (SELECT "id" FROM "memberships" WHERE "phone" = ${TEL})`)).toHaveLength(1)
  })
})
