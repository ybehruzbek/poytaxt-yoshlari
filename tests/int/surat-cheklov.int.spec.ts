import { sql } from '@payloadcms/db-postgres'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'

import { avvalgiSurat, cheklovOl, eskiOlinganlarniOchir, cheklovXatosi, OGOH, OLIB_TASHLANDI, radQayd, suratYopiqmi, YOPIQ } from '@/lib/guvohnoma/surat-cheklov'
import { IZ_BOYI, IZ_ENI } from '@/lib/guvohnoma/surat-farqi'
import { drizzle } from '@/lib/tgchat/yozish'

const q = async (x: ReturnType<typeof sql>) => (await (await drizzle()).execute(x)).rows
const iz = (f: (i: number) => number) => Buffer.from(Array.from({ length: IZ_ENI * IZ_BOYI }, (_, i) => f(i) & 255)).toString('base64')
const olingan = iz((i) => i * 7)
const boshqa = iz((i) => 255 - i * 3)

describe('talabga mos bo‘lmagan suratni qayta yuklash', () => {
  let chat = 0
  let surat = 0
  let azo = 0
  const toz = async () => {
    await q(sql`DELETE FROM "xodim_jurnali" WHERE "kim" = 'sinov-cheklov'`)
    await q(sql`DELETE FROM "volunteers" WHERE "name" = 'Sinov Cheklov'`)
    await q(sql`DELETE FROM "membership_photos" WHERE "filename" = 'sinov-cheklov.jpg'`)
    await q(sql`DELETE FROM "tg_chats" WHERE "chat_id" = '990881'`)
  }
  beforeAll(async () => {
    await toz()
    chat = Number((await q(sql`INSERT INTO "tg_chats" ("chat_id") VALUES ('990881') RETURNING "id"`))[0].id)
    surat = Number((await q(sql`INSERT INTO "membership_photos" ("filename", "iz") VALUES ('sinov-cheklov.jpg', ${olingan}) RETURNING "id"`))[0].id)
    azo = Number((await q(sql`INSERT INTO "volunteers" ("name", "phone", "birth_year", "place", "dirs", "status", "tg_chat_id") VALUES ('Sinov Cheklov', '+998900000000', 2005, 'Sinov', 'Sinov', 'qabul', ${chat}) RETURNING "id"`))[0].id)
    await q(sql`INSERT INTO "xodim_jurnali" ("tur", "yozuv", "amal", "izoh", "kim") VALUES ('volunteers', ${azo}, ${OLIB_TASHLANDI}, ${`Talabga mos emas. ${avvalgiSurat(surat)}`}, 'sinov-cheklov')`)
  })
  beforeEach(() => cheklovOl(chat))
  afterAll(toz)

  it('boshqa surat qabul qilinadi', async () => {
    expect(await cheklovXatosi(chat, boshqa)).toBeNull()
  })
  it('o‘sha surat: avval ogohlantirish, keyin yuklash yopiladi, boshqa surat ham o‘tmaydi', async () => {
    expect(await cheklovXatosi(chat, `${boshqa}.${olingan}`)).toBe(OGOH)
    expect(await suratYopiqmi(chat)).toBe(false)
    expect(await cheklovXatosi(chat, olingan)).toBe(YOPIQ)
    expect(await cheklovXatosi(chat, boshqa)).toBe(YOPIQ)
    await cheklovOl(chat)
    expect(await cheklovXatosi(chat, boshqa)).toBeNull()
  })
  it('faqat kiyimi uchun olingan surat a’zoga qaytadi, koordinatorga emas', async () => {
    await q(sql`UPDATE "xodim_jurnali" SET "izoh" = ${`Talabga mos emas: kiyim rasmiy emas. ${avvalgiSurat(surat)}`} WHERE "kim" = 'sinov-cheklov'`)
    expect(await cheklovXatosi(chat, olingan)).toBeNull()
    expect(await cheklovXatosi(chat, olingan, true)).toBe(OGOH)
  })
  it('olingan surat 30 kun saqlanadi, keyin o‘chiriladi', async () => {
    const bor = async () => (await q(sql`SELECT 1 FROM "membership_photos" WHERE "id" = ${surat}`)).length
    await eskiOlinganlarniOchir()
    expect(await bor()).toBe(1)
    await q(sql`UPDATE "xodim_jurnali" SET "created_at" = now() - interval '31 days' WHERE "kim" = 'sinov-cheklov'`)
    await eskiOlinganlarniOchir()
    expect(await bor()).toBe(0)
  })
  it('Kengash uchinchi marta olib tashlaganda yopiladi', async () => {
    expect(await radQayd(chat)).toEqual({ soni: 1, yopiq: false })
    expect(await radQayd(chat)).toEqual({ soni: 2, yopiq: false })
    expect(await radQayd(chat)).toEqual({ soni: 3, yopiq: true })
  })
})
