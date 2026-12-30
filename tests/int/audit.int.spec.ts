import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

import { izFarqi } from '@/lib/guvohnoma/surat-farqi'
import { tadbirlariniKochir } from '@/lib/guvohnoma/takror'
import { javobBer, mosmi, navbatdan, ochYozuv, tadbirOl, yozuvi } from '@/lib/tadbir/baza'
import { ozgarishBelgila } from '@/lib/tadbir/xabar'
import { TgXato, vaqtincha } from '@/lib/tgchat/api'
import { drizzle } from '@/lib/tgchat/yozish'
import type { Meet } from '@/payload-types'

const NOM = 'Audit sinov tadbiri'
const kim = (n: number) => ({ ism: `Sinov Odam ${n}`, joy: 'Sinov', tel: '' })
describe('tadbir ro‘yxati: joy, navbat va ko‘chirish', () => {
  let t: Meet
  const c: number[] = []
  const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
  const ozgartir = async (x: ReturnType<typeof sql>) => (await q(sql`UPDATE "meets" SET ${x} WHERE "id" = ${t.id}`), (t = (await tadbirOl(t.id))!))
  const holat = async (chat: number) => (await yozuvi(t.id, chat))?.status
  const toz = async () => {
    await q(sql`DELETE FROM "meet_people" WHERE "meet_id" IN (SELECT "id" FROM "meets" WHERE "title" = ${NOM})`)
    await q(sql`DELETE FROM "meets" WHERE "title" = ${NOM}`)
    await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" LIKE '99077%'`)
  }
  beforeAll(async () => {
    await toz()
    for (let i = 0; i < 5; i++) c.push(Number((await q(sql`INSERT INTO "tg_chats" ("chat_id") VALUES (${`99077${i}`}) RETURNING "id"`))[0].id))
    const id = Number((await q(sql`INSERT INTO "meets" ("title", "start", "end", "place", "status", "audience", "limit", "secret") VALUES (${NOM}, now() + interval '2 days', now() + interval '50 hours', 'Sinov', 'ochiq', 'hamma', 1, 'x') RETURNING "id"`))[0].id)
    t = (await tadbirOl(id))!
  })
  afterAll(toz)

  it('ro‘yxatdagi odam qayta bossa yoki joylar kamaysa, navbatga tushib qolmaydi', async () => {
    expect(await javobBer(t, c[0], true, kim(0))).toMatchObject({ ok: true, holat: 'boradi' })
    expect(await javobBer(t, c[1], true, kim(1))).toMatchObject({ holat: 'navbat' })
    await q(sql`INSERT INTO "meet_people" ("meet_id", "key", "token", "status", "role") VALUES (${t.id}, ${`${t.id}:q:audit`}, 'audit-qolda-sinov', 'boradi', 'qatnashchi')`)
    expect(await javobBer(t, c[0], true, kim(0))).toMatchObject({ holat: 'boradi' })
    await q(sql`DELETE FROM "meet_people" WHERE "token" = 'audit-qolda-sinov'`)
  })
  it('yangi odam navbatdagidan oldinga o‘tmaydi', async () => {
    await ozgartir(sql`"limit" = 2`)
    expect(await javobBer(t, c[2], true, kim(2))).toMatchObject({ holat: 'navbat' })
    expect(await navbatdan(t)).toEqual([c[1]])
  })
  it('ro‘yxat yopilgach yozilib bo‘lmaydi, lekin borolmasligini aytish mumkin va joy navbatdagiga o‘tadi', async () => {
    await ozgartir(sql`"status" = 'yopiq'`)
    expect(await javobBer(t, c[3], true, kim(3))).toMatchObject({ ok: false, sabab: 'yopiq' })
    expect(await javobBer(t, c[0], false, null)).toMatchObject({ ok: true, holat: 'bormaydi' })
    expect(await navbatdan(t)).toEqual([c[2]])
  })
  it('joylar chegarasi olib tashlansa, navbatdagilarning hammasi o‘tadi', async () => {
    await ozgartir(sql`"status" = 'ochiq'`)
    await javobBer(t, c[0], true, kim(0))
    expect(await holat(c[0])).toBe('navbat')
    await ozgartir(sql`"limit" = NULL`)
    expect(await navbatdan(t)).toEqual([c[0]])
  })
  it('“hamma a’zolar” tadbiri guvohnomasi yo‘q odamga ochiq emas', async () => {
    expect(await mosmi(t, c[4])).toBe(false)
  })
  it('vaqti ko‘chsa, eslatmalar yangidan yuboriladi va o‘zgarish xabari navbatga turadi', async () => {
    await q(sql`UPDATE "meet_people" SET "sent" = 'tkb' WHERE "meet_id" = ${t.id} AND "chat_id" = ${c[1]}`)
    await ozgarishBelgila(t.id, true)
    expect((await yozuvi(t.id, c[1]))?.sent).toBe('to')
  })
  it('Telegram hisobi almashsa, tadbiri va chaqirgan do‘stlari ham o‘tadi', async () => {
    await ochYozuv(t.id, c[4], null)
    await q(sql`UPDATE "meet_people" SET "inviter_id" = ${c[1]} WHERE "meet_id" = ${t.id} AND "chat_id" = ${c[2]}`)
    const token = (await yozuvi(t.id, c[1]))!.token
    await tadbirlariniKochir(c[1], c[4])
    expect(await yozuvi(t.id, c[1])).toBeNull()
    expect(await yozuvi(t.id, c[4])).toMatchObject({ token, status: 'boradi' })
    expect((await q(sql`SELECT "inviter_id"::int i FROM "meet_people" WHERE "meet_id" = ${t.id} AND "chat_id" = ${c[2]}`))[0].i).toBe(c[4])
  })
})

describe('uzilish va surat taqqoslash', () => {
  it('faqat xabar aniq bormagan xatoda qayta uriniladi', () => {
    expect(vaqtincha(new TgXato(429, 'x'))).toBe(true)
    expect(vaqtincha(Object.assign(new TgXato(0, 'x'), { cause: { code: 'ECONNREFUSED' } }))).toBe(true)
    expect(vaqtincha(new TgXato(0, 'javob kelmadi'))).toBe(false)
    expect(vaqtincha(new TgXato(403, 'x'))).toBe(false)
  })
  it('erta to‘xtash natijani o‘zgartirmaydi va 20 000 ta surat tez taqqoslanadi', () => {
    const iz = () => Uint8Array.from({ length: 768 }, () => Math.random() * 256)
    const [a, l] = [iz(), Array.from({ length: 300 }, iz)]
    for (const b of l) expect(izFarqi(a, b, 4) <= 4).toBe(izFarqi(a, b) <= 4)
    expect(izFarqi(a, a.map((x) => Math.min(255, x + 2)), 4)).toBeLessThanOrEqual(4)
    const t0 = performance.now()
    for (let i = 0; i < 20_000; i++) izFarqi(a, l[i % 300], 4)
    expect(performance.now() - t0).toBeLessThan(400)
  })
})
