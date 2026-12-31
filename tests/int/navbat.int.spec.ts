import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'

import { drizzle } from '@/lib/tgchat/yozish'

let javob: () => { status: number; body: unknown } | Error = () => ({ status: 200, body: { ok: true, result: { message_id: 1 } } })
const ketgan: string[] = []
let raqam = 0
process.env.TG_CHAT_BOT_TOKEN = `1:${'a'.repeat(30)}`
vi.stubGlobal('fetch', async (_u: string, o: RequestInit) => {
  const j = javob()
  if (j instanceof Error) throw j
  if (j.status === 200) ketgan.push(JSON.parse(String(o.body)).text)
  return new Response(JSON.stringify(j.status === 200 ? { ok: true, result: { message_id: ++raqam } } : j.body), { status: j.status })
})
const { navbatdanYubor, navbatniYubor } = await import('@/lib/tgchat/navbat')
const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows

describe('avtomatik xabarlar navbati', () => {
  let chat = 0
  const qoldi = () => q(sql`SELECT "n", "keyin" > now() AS kutadi FROM "tg_navbat" WHERE "chat_id" = ${chat}`)
  const toz = async () => {
    await q(sql`DELETE FROM "tg_navbat" WHERE "chat_id" IN (SELECT "id" FROM "tg_chats" WHERE "chat_id" = '990880')`)
    await q(sql`DELETE FROM "tg_messages" WHERE "chat_id" IN (SELECT "id" FROM "tg_chats" WHERE "chat_id" = '990880')`)
    await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" = '990880'`)
  }
  beforeAll(async () => {
    await toz()
    chat = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id") VALUES ('990880') RETURNING "id"`))[0].id)
  })
  beforeEach(async () => {
    await q(sql`DELETE FROM "tg_navbat" WHERE "chat_id" = ${chat}`)
    ketgan.length = 0
    javob = () => ({ status: 200, body: null })
  })
  afterAll(toz)
  const vaqtiKeldi = () => q(sql`UPDATE "tg_navbat" SET "keyin" = now() - interval '1 second' WHERE "chat_id" = ${chat}`)

  it('yetib borgan xabar navbatda qolmaydi', async () => {
    await navbatdanYubor(chat, 'Sinov')
    expect(ketgan).toHaveLength(1)
    expect(await qoldi()).toHaveLength(0)
  })
  it('Telegram ishlamay turganda xabar saqlanadi va bir marta yetib boradi', async () => {
    javob = () => ({ status: 502, body: { ok: false, description: 'Bad Gateway' } })
    await navbatdanYubor(chat, 'Sinov')
    expect(await qoldi()).toMatchObject([{ n: '1', kutadi: true }])
    javob = () => ({ status: 200, body: null })
    await navbatniYubor() // vaqti kelmagan
    expect(ketgan).toHaveLength(0)
    await vaqtiKeldi()
    await navbatniYubor()
    await navbatniYubor()
    expect(ketgan).toHaveLength(1)
    expect(await qoldi()).toHaveLength(0)
  })
  it('server o‘chib qolganda yozilgan xabar tugmasi bilan yuboriladi', async () => {
    await q(sql`INSERT INTO "tg_navbat" ("chat_id", "matn", "tugmalar", "n", "keyin") VALUES (${chat}, 'Qolgan', '[{"text":"A","callback_data":"f:a"}]'::jsonb, 0, now() - interval '1 second')`)
    await navbatniYubor()
    expect(ketgan).toHaveLength(1)
  })
  it('javobi kelmagan so‘rov ko‘pi bilan ikki marta qayta uriniladi', async () => {
    javob = () => new Error('timeout')
    await navbatdanYubor(chat, 'Sinov')
    for (let i = 0; i < 2; i++) (expect(await qoldi()).toHaveLength(1), await vaqtiKeldi(), await navbatniYubor())
    expect(await qoldi()).toHaveLength(0)
  })
  it('qabul qilinmaydigan va bloklangan suhbatga xabar takrorlanmaydi', async () => {
    javob = () => ({ status: 400, body: { ok: false, description: 'Bad Request' } })
    await navbatdanYubor(chat, 'Sinov')
    expect(await qoldi()).toHaveLength(0)
    await q(sql`UPDATE "tg_chats" SET "blocked" = true WHERE "id" = ${chat}`)
    await navbatdanYubor(chat, 'Sinov')
    expect(await qoldi()).toHaveLength(0)
    expect(ketgan).toHaveLength(0)
  })
})
