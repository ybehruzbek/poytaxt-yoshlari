// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeEach, expect, it } from 'vitest'

import { db, drizzle } from '@/lib/tgchat/yozish'
import { asosiyIsm, koordinatorTuzat } from '@/lib/yetakchi/tuzatish'

const J = 'Asosiy ism sinovi OTT'
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const toz = () => q(sql`DELETE FROM "officers" WHERE "place" = ${J}`)
let id = 0
const ol = async () => (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true })
beforeEach(async () => {
  await db()
  await toz()
  id = Number((await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "direction", "unit", "appointed_at", "cert_no", "cert_valid_until") VALUES ('qabul', 'yonalish', 'K', 'Karimova', 'Nodira', '+998900009977', ${J}, 'Ekologiya', 'Ekologiya', '2026-09-01', 'ASOSISM-1', '2099-01-01') RETURNING "id"`))[0].id)
})
afterAll(toz)
const tuzat = async (t: { lastName?: string; firstName?: string; course?: string }, kim?: 'kengash') => (await koordinatorTuzat(await ol(), t, kim)).ok

it('koordinator ismi boshqa odamga, oz-ozdan ham, o‘tkazilmaydi', async () => {
  for (const t of [{ firstName: 'Sevara' }, { lastName: 'Aliyeva' }]) expect(await tuzat(t)).toBe(false)
  expect(await tuzat({ lastName: 'Karimowa' })).toBe(true)
  expect(asosiyIsm(await ol())).toEqual({ lastName: 'Karimova', firstName: 'Nodira' })
  expect(await tuzat({ lastName: 'Karimoqa' })).toBe(true)
  expect(await tuzat({ lastName: 'Karamoqi' })).toBe(false)
  expect((await ol()).lastName).toBe('Karimoqa')
  // boshqa ma’lumot o‘zgarsa, asos saqlanadi
  expect(await tuzat({ course: 'Bakalavriat, 2-kurs talabasi' })).toBe(true)
  expect(asosiyIsm(await ol()).lastName).toBe('Karimova')
})
it('Kengash tuzatgan ism tasdiqlangan hisoblanadi va yangi asos bo‘ladi', async () => {
  await tuzat({ lastName: 'Karimowa' })
  expect(await tuzat({ lastName: 'Aliyeva' }, 'kengash')).toBe(true)
  expect(asosiyIsm(await ol())).toEqual({ lastName: 'Aliyeva', firstName: 'Nodira' })
  expect(await tuzat({ lastName: 'Karimova' })).toBe(false)
  expect(await tuzat({ lastName: 'Alieva' })).toBe(true)
})
it('bir vaqtda kelgan ikki tuzatishdan faqat bittasi o‘tadi', async () => {
  const o = await ol()
  const r = await Promise.all([koordinatorTuzat(o, { lastName: 'Karimowa' }), koordinatorTuzat(o, { lastName: 'Karimoba' })])
  expect(r.filter((x) => x.ok)).toHaveLength(1)
})
