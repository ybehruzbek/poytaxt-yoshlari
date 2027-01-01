// @vitest-environment node
import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'

vi.mock('server-only', () => ({}))
const quti = new Map<string, string>()
vi.mock('next/headers', () => ({
  cookies: async () => ({ get: (k: string) => (quti.has(k) ? { value: quti.get(k) } : undefined), set: (k: string, v: string) => void quti.set(k, v), delete: (k: string) => void quti.delete(k) }),
}))

const ID = 971500
const SOXTA = () => `${ID}.${Math.floor(Date.now() / 1000) + 30 * 86_400}.${'A'.repeat(43)}`
const d = async () => (await import('@/lib/tgchat/yozish')).drizzle()
const tozala = async () => {
  await (await d()).execute(sql`DELETE FROM "officers" WHERE "tg_chat_id" BETWEEN ${ID} AND ${ID + 9}`)
  await (await d()).execute(sql`DELETE FROM "tg_chats" WHERE "id" BETWEEN ${ID} AND ${ID + 9}`)
}
const ol = async () => ({ k: await import('@/lib/kabinet/sessiya'), y: await import('@/lib/guvohnoma/yetakchi-sessiya'), r: await import('@/lib/guvohnoma/rahbar') })

beforeAll(async () => {
  await (await import('@/lib/tgchat/yozish')).db()
  await tozala()
  for (const i of [0, 1]) await (await d()).execute(sql`INSERT INTO "tg_chats" ("id", "chat_id") VALUES (${ID + i}, ${`${ID + i}`})`)
  await (await d()).execute(sql`INSERT INTO "officers" ("name", "first_name", "last_name", "phone", "place", "appointed_at", "post", "status", "tg_chat_id", "cert_no", "cert_token", "cert_code", "cert_valid_until")
    VALUES ('Sinov', 'Nilufar', 'Sinova', '+998900000000', 'Sinov OTT', '2026-01-01', 'yetakchi', 'qabul', ${ID}, 'SINOV-BK-1', 'sinov-bk-token-1', 'sinov-bk-kod-1', '2099-01-01')`)
}, 60_000)
afterAll(tozala)

describe('kabinet bitta', () => {
  it('shaxsiy kabinetga kirgan yetakchiga tashkilot qismi ham ochiq, lekin parolni qayta kirmasdan almashtirib bo‘lmaydi', async () => {
    const { k, y } = await ol()
    quti.clear()
    await k.kabinetOch(ID)
    expect((await y.sessiyaYetakchisi())?.certNo).toBe('SINOV-BK-1')
    expect(await k.yangiKirgan()).toBe(true)
    expect(await y.sessiyaYangi()).toBe(false)
    quti.set('yetakchi', SOXTA()) // imzosiz cookie “hozirgina kirilgan” deb hisoblanmaydi
    expect((await y.sessiyaYetakchisi())?.certNo).toBe('SINOV-BK-1')
    expect(await y.sessiyaYangi()).toBe(false)
  })
  it('yetakchi bo‘lib kirganda shaxsiy qism ochiq, lekin “hozirgina kirilgan” emas', async () => {
    const { k, y, r } = await ol()
    quti.clear()
    await y.sessiyaOch((await r.yetakchiByChat(ID))!)
    expect((await k.kabinetChat())?.id).toBe(ID)
    expect(await y.sessiyaYangi()).toBe(true)
    expect(await k.yangiKirgan()).toBe(false)
    quti.set('kabinet', SOXTA())
    expect(await k.yangiKirgan()).toBe(false)
    expect(await k.yangiEgasi(ID)).toBeNull()
  })
  it('yetakchi bo‘lmagan odamga tashkilot qismi ochilmaydi, bekor qilingan guvohnoma darhol yopiladi', async () => {
    const { k, y } = await ol()
    quti.clear()
    await k.kabinetOch(ID + 1)
    expect(await y.sessiyaEgasi()).toBeNull()
    await k.kabinetOch(ID)
    expect(await y.sessiyaEgasi()).not.toBeNull()
    await (await d()).execute(sql`UPDATE "officers" SET "cert_revoked_at" = now() WHERE "tg_chat_id" = ${ID}`)
    expect(await y.sessiyaEgasi()).toBeNull()
  })
})
