import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { drizzle } from '@/lib/tgchat/yozish'
import { koordinatorligi } from '@/lib/yetakchi/bitta'

const TEL = '+998900008811'
describe('bitta odamga bir vaqtda bitta koordinatorlik', () => {
  let id = 0
  const toz = async () => void (await (await drizzle()).execute(sql`DELETE FROM "officers" WHERE "phone" = ${TEL}`))
  beforeAll(async () => {
    await toz()
    const r = await (await drizzle()).execute(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "unit", "appointed_at", "cert_token", "cert_code", "cert_no", "cert_valid_until")
      VALUES ('qabul', 'fakultet', 'Bittova Sinov', 'Bittova', 'Sinov', ${TEL}, 'Sinov universiteti', 'Sinov fakulteti', '2026-09-01', md5('bitta1'), 'BITTA1', 'FK-2026-9911', '2027-01-10') RETURNING "id"`)
    id = Number(r.rows[0].id)
  })
  afterAll(toz)
  it('telefon raqami bo‘yicha topadi va hisobi boshqa ekanini bildiradi', async () => {
    expect(await koordinatorligi({ chat: null, phone: TEL }, 'amalda')).toMatchObject({ id, ozi: false, certNo: 'FK-2026-9911' })
  })
  it('o‘zini hisobga olmaydi, kutayotgan ariza alohida', async () => {
    expect(await koordinatorligi({ chat: null, phone: TEL, bundan: id }, 'amalda')).toBeNull()
    expect(await koordinatorligi({ chat: null, phone: TEL }, 'kutmoqda')).toBeNull()
    expect(await koordinatorligi({ chat: null, phone: null }, 'amalda')).toBeNull()
  })
  it('muddati tugayotgan bo‘lsa, yangi ariza mumkin', async () => {
    expect(await koordinatorligi({ chat: null, phone: TEL }, 'amalda', { kun: '2027-02-01' })).toBeNull()
  })
})
