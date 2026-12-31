import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'

import { TgXato, ulanmadi } from './api'
import { db, drizzle, matnYubor, type Tugma } from './yozish'

/**
 * Avtomatik xabarlar navbati: murojaat raqami, ariza natijasi va shu kabilar avval bazaga yoziladi, keyin yuboriladi.
 * Sayt yangilansa yoki Telegram vaqtincha ishlamasa, xabar yo‘qolmaydi: taymer uni qayta yuboradi. Yetib borgani o‘chiriladi.
 * `keyin` — boshqa nusxa shu vaqtgacha tegmaydi: yangilanish paytida ikki server bir xabarni baravar yubormaydi.
 */
const BAND = 6 * 60_000 // tg() 429 xatosida o‘zi ham bir necha daqiqa kutishi mumkin
const MUDDAT = 2 * 86_400_000 // eskirgan xabar yuborilmaydi
const NOANIQ_MAX = 2
type Qator = { id: number; chat: number; matn: string; tugmalar: Tugma[]; n: number }
const vaqt = (ms: number) => new Date(Date.now() + ms).toISOString()

/** 429, server xatosi yoki ulanmagan so‘rov: xabar aniq bormagan. Javob kutib qolingani noaniq: u ko‘pi bilan ikki marta uriniladi */
const qaytaUrinsinmi = (e: unknown, n: number) => e instanceof TgXato && (e.kod === 429 || e.kod >= 500 || ulanmadi(e) || (e.kod === 0 && n < NOANIQ_MAX))
const ochir = async (id: number) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_navbat" WHERE "id" = ${id}`))

async function urin(q: Qator): Promise<boolean> {
  const c = await (await db()).findByID({ collection: 'tg-chats', id: q.chat, depth: 0, overrideAccess: true, disableErrors: true })
  if (!c || c.blocked) return (await ochir(q.id), false)
  try {
    await matnYubor(c, q.matn, undefined, q.tugmalar)
  } catch (e) {
    logError('telegram-xabar', e)
    if (!qaytaUrinsinmi(e, q.n)) await ochir(q.id)
    else await (await drizzle()).execute(sql`UPDATE "tg_navbat" SET "n" = ${q.n + 1}, "keyin" = ${vaqt(Math.min(2 ** q.n * 60_000, 3 * 3600_000))}::timestamptz WHERE "id" = ${q.id}`)
    return false
  }
  await ochir(q.id)
  return true
}

/** Xabarni navbatga yozib, darhol yuborishga urinadi */
export async function navbatdanYubor(chat: number, matn: string, tugmalar: Tugma[] = []): Promise<void> {
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_navbat" ("chat_id", "matn", "tugmalar", "n", "keyin") VALUES (${chat}, ${matn}, ${JSON.stringify(tugmalar)}::jsonb, 0, ${vaqt(BAND)}::timestamptz) RETURNING "id"`)
  await urin({ id: Number(r.rows[0].id), chat, matn, tugmalar, n: 0 })
}

let ishlayapti = false
/** Vaqti kelgan xabarlar: har biri olingan zahoti band qilinadi */
export async function navbatniYubor(): Promise<number> {
  if (ishlayapti) return 0
  ishlayapti = true
  try {
    const d = await drizzle()
    await d.execute(sql`DELETE FROM "tg_navbat" WHERE "created_at" < ${vaqt(-MUDDAT)}::timestamptz`)
    for (let ketdi = 0, i = 0; ; i++) {
      const r = i < 200 ? await d.execute(sql`UPDATE "tg_navbat" SET "keyin" = ${vaqt(BAND)}::timestamptz WHERE "id" = (SELECT "id" FROM "tg_navbat" WHERE "keyin" <= now() ORDER BY "id" LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING "id", "chat_id" AS chat, "matn", "tugmalar", "n"`) : null
      const q = r?.rows[0]
      if (!q) return ketdi
      if (await urin({ id: Number(q.id), chat: Number(q.chat), matn: String(q.matn), tugmalar: (q.tugmalar as Tugma[]) ?? [], n: Number(q.n) })) ketdi++
    }
  } finally {
    ishlayapti = false
  }
}

export function navbatTaymeri(): void {
  setInterval(() => void navbatniYubor().catch((e) => logError('xabar-navbati', e)), 60_000)
}
