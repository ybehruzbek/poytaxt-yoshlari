import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { amalQilishMuddati, YOSHI_OSHGAN, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { azolikMuddatiniMosla, saylanganMuddati } from '@/lib/guvohnoma/saylangan'
import { drizzle } from '@/lib/tgchat/yozish'

const TEL = '+998900008822'
const KIM = { lastName: 'Yoshova', firstName: 'Sinov' }
describe('saylanganlarga yosh chegarasi qo‘llanilmaydi (Ustav, 4.3-band)', () => {
  let chat = 0
  const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
  const muddat = async () => (await q(sql`SELECT "cert_valid_until" AS m FROM "memberships" WHERE "phone" = ${TEL}`))[0].m
  const toz = async () => {
    await q(sql`DELETE FROM "memberships" WHERE "phone" = ${TEL}`)
    await q(sql`DELETE FROM "officers" WHERE "phone" = ${TEL}`)
    await q(sql`DELETE FROM "tg_chats" WHERE "phone" = ${TEL}`)
  }
  beforeAll(async () => {
    await toz()
    chat = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id", "phone") VALUES ('990008822', ${TEL}) RETURNING "id"`))[0].id)
    await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "appointed_at", "cert_token", "cert_code", "cert_no", "cert_valid_until", "tg_chat_id")
      VALUES ('qabul', 'fakultet', 'Yoshova Sinov', 'Yoshova', 'Sinov', ${TEL}, 'Sinov universiteti', '2026-09-01', md5('yosh1'), 'YOSHI1', 'FK-2026-9922', '2099-01-10', ${chat})`)
    await q(sql`INSERT INTO "memberships" ("status", "name", "last_name", "first_name", "birth_date", "birth_year", "phone", "place", "cert_no", "cert_valid_until", "tg_chat_id")
      VALUES ('qabul', 'Yoshova Sinov', 'Yoshova', 'Sinov', '1990-05-05', 1990, ${TEL}, 'Sinov universiteti', '2026-99922', '2021-05-04', ${chat})`)
  })
  afterAll(toz)
  it('yosh: saylangan bo‘lsa 30 dan katta ham mumkin, 14 dan kichik mumkin emas', () => {
    expect(yoshXatosi('1990-05-05', '2026-12-30')).toBe(YOSHI_OSHGAN)
    expect(yoshXatosi('1990-05-05', '2026-12-30', true)).toBeNull()
    expect(yoshXatosi('2015-05-05', '2026-12-30', true)).toMatch(/14 yoshga/)
  })
  it('muddat: qaysi biri kech bo‘lsa, o‘sha', () => {
    expect(amalQilishMuddati('1990-05-05')).toBe('2021-05-04')
    expect(amalQilishMuddati('1990-05-05', '2029-01-10')).toBe('2029-01-10')
    expect(amalQilishMuddati('2006-05-05', '2029-01-10')).toBe('2037-05-04')
  })
  it('koordinatorning a’zolik muddati vakolatiga moslanadi, bekor qilinsa qaytadi', async () => {
    expect(await saylanganMuddati(chat, KIM)).toBe('2099-01-10')
    expect(await saylanganMuddati(null, KIM)).toBeNull()
    expect(await saylanganMuddati(chat, { lastName: 'Begonov', firstName: 'Sinov' })).toBeNull()
    await azolikMuddatiniMosla(chat)
    expect(await muddat()).toBe('2099-01-10')
    await q(sql`UPDATE "officers" SET "cert_revoked_at" = now() WHERE "phone" = ${TEL}`)
    expect(await saylanganMuddati(chat, KIM)).toBeNull()
    await azolikMuddatiniMosla(chat)
    expect(await muddat()).toBe('2021-05-04')
  })
})
