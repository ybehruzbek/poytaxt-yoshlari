// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeEach, expect, it } from 'vitest'

import { drizzle } from '@/lib/tgchat/yozish'
import { yaqinOdam } from '@/lib/yetakchi/malumot'
import { asosiyIsm } from '@/lib/yetakchi/sorov'

const J = 'Asosiy ism sinovi OTT'
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const toz = async () => {
  await q(sql`DELETE FROM "leader_requests" WHERE "place" = ${J}`)
  await q(sql`DELETE FROM "officers" WHERE "place" = ${J}`)
}
let id = 0
const hozir = (lastName: string, firstName = 'Nodira') => ({ id, lastName, firstName }) as never
const tuzatdi = (eski: string, yangi: string, status = 'bajarildi') => q(sql`INSERT INTO "leader_requests" ("kind", "status", "place", "target_id", "data") VALUES ('koordinator', ${status}::"enum_leader_requests_status", ${J}, ${id}, ${JSON.stringify([{ k: 'lastName', t: 'Familiyasi', eski, yangi }])}::jsonb)`)
beforeEach(async () => {
  await toz()
  id = Number((await q(sql`INSERT INTO "officers" ("status", "post", "name", "last_name", "first_name", "phone", "place", "appointed_at") VALUES ('qabul', 'yonalish', 'K', 'Karimova', 'Nodira', '+998900009977', ${J}, '2026-09-01') RETURNING "id"`))[0].id)
})
afterAll(toz)

it('koordinator ismi oz-ozdan boshqa odamga o‘tkazilmaydi', async () => {
  expect(await asosiyIsm(hozir('Karimova'))).toEqual({ lastName: 'Karimova', firstName: 'Nodira' })
  await tuzatdi('Karimova', 'Karimowa')
  await tuzatdi('Karimowa', 'Karimoqa')
  const asos = await asosiyIsm(hozir('Karimoqa'))
  expect(asos.lastName).toBe('Karimova')
  expect(yaqinOdam(asos, { lastName: 'Karimava', firstName: 'Nodira' })).toBe(true)
  for (const x of [{ lastName: 'Karamoqi', firstName: 'Nodira' }, { lastName: 'Karimova', firstName: 'Sevara' }, { lastName: 'Aliyeva', firstName: 'Nodira' }]) expect(yaqinOdam(asos, x)).toBe(false)
})
it('Kengash ismni o‘zi tuzatgan bo‘lsa, o‘shanisi asos bo‘ladi', async () => {
  await tuzatdi('Karimova', 'Karimowa')
  expect((await asosiyIsm(hozir('Aliyeva'))).lastName).toBe('Aliyeva') // panelda almashtirilgan
  await tuzatdi('Aliyeva', 'Alieva')
  expect((await asosiyIsm(hozir('Alieva'))).lastName).toBe('Aliyeva')
  await tuzatdi('Alieva', 'Valiyeva', 'qabul') // Kengash tasdiqlagan so‘rov
  expect((await asosiyIsm(hozir('Valiyeva'))).lastName).toBe('Valiyeva')
})
