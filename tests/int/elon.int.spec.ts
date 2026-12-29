// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))

const { elonOch } = await import('@/lib/yetakchi/elon')
const { db, drizzle } = await import('@/lib/tgchat/yozish')

const PLACE = 'Elon sinovi OTT'
// raqamlari bir-birining oxiri bo‘lgan ikki suhbat: 900005 va 1900005
const [A, B] = [900005, 1900005]
const tozala = async () => {
  const d = await drizzle()
  await d.execute(sql`DELETE FROM "leader_posts" WHERE "place" = ${PLACE}`)
  await d.execute(sql`DELETE FROM "tg_chats" WHERE "id" IN (${A}, ${B})`)
}
afterAll(tozala)

it('kuniga uchta xabar: har bir yetakchi o‘z hisobida', async () => {
  await db()
  await tozala()
  await (await drizzle()).execute(sql`INSERT INTO "tg_chats" ("id", "chat_id") VALUES (${A}, 'sinov-a'), (${B}, 'sinov-b')`)
  const y = (tgChat: number) => ({ id: tgChat, name: 'Sinov', place: PLACE, tgChat }) as never
  for (let i = 0; i < 3; i++) expect(await elonOch(y(B), `Xabar ${i}`)).not.toBeNull()
  expect(await elonOch(y(B), 'To‘rtinchi')).toBeNull()
  expect(await elonOch(y(A), 'Boshqa yetakchi')).not.toBeNull()
}, 40_000)
