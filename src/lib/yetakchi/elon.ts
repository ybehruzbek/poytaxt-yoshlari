import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { botYoqilgan, sekin, tg, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { LeaderPost, Officer } from '@/payload-types'

import { elonOluvchilar, yetakchiChati } from './azolar'
import { blokXatosi } from '@/lib/tgchat/blok'

export const ELON_MAX = 1500
/** E’lon sarlavhasi: a’zo e’longa javob (Reply) yozsa, xabar yetakchiga borishi shundan bilinadi */
export const ELON_BELGI = 'yoshlar yetakchisining e’loni'
const xavfsiz = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** Kuniga uchtagacha: a’zolar botni bezor bo‘lib to‘xtatib qo‘ymasin. Bir vaqtda ikki marta bosilsa, kalit yagona bo‘lgani uchun bittasi o‘tadi */
export const ELON_KUNIGA = 3
export const ELON_TUGADI = 'Bugungi xabarlar soni tugadi. Keyingisini ertaga yuborishingiz mumkin.'
export async function elonOch(y: Officer, text: string): Promise<LeaderPost | null> {
  const yc = yetakchiChati(y)
  if (!yc) return null
  // aniq kalitlar bo‘yicha sanaladi: “5:…” qidirilganda “15:…” hisobga qo‘shilib ketmasin
  const kalitlar = Array.from({ length: ELON_KUNIGA }, (_, i) => `${yc}:${bugunSana()}${i ? `:${i + 1}` : ''}`)
  const soni = (await (await db()).count({ collection: 'leader-posts', where: { key: { in: kalitlar } }, overrideAccess: true })).totalDocs
  if (soni >= ELON_KUNIGA) return null
  const key = kalitlar[soni]
  const r = await (await drizzle()).execute(sql`INSERT INTO "leader_posts" ("place", "leader_chat_id", "leader_name", "text", "status", "total", "sent", "key", "updated_at", "created_at")
    VALUES (${y.place}, ${yc}, ${y.name}, ${text}, 'ketmoqda', ${(await elonOluvchilar(y.place, yc)).length}, 0, ${key}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "id"`)
  return r.rows.length ? (await db()).findByID({ collection: 'leader-posts', id: Number(r.rows[0].id), depth: 0, overrideAccess: true }) : null
}
export const elonlar = async (y: Officer) => (await (await db()).find({ collection: 'leader-posts', where: { and: [{ place: { equals: y.place } }, { leaderChat: { equals: yetakchiChati(y) ?? 0 } }] }, sort: '-createdAt', limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
export const bugunYuborilgan = (l: LeaderPost[]) => l.filter((x) => x.key.includes(`:${bugunSana()}`)).length

const g = globalThis as { __elon?: Set<number> }
const ketmoqda = (g.__elon ??= new Set())

/**
 * E’lonni tarqatadi: soniyasiga 15 tadan. Har bir oluvchi `tg_notices`da belgilanadi — server o‘rtada qayta ishga tushsa,
 * qolganidan davom etadi va hech kimga ikki marta bormaydi.
 */
export async function elonTarqat(id: number): Promise<void> {
  if (!botYoqilgan() || ketmoqda.has(id)) return
  ketmoqda.add(id)
  try {
    const d = await drizzle()
    const e = await (await db()).findByID({ collection: 'leader-posts', id, depth: 0, overrideAccess: true })
    if (e.status !== 'ketmoqda') return
    const text = `<b>${xavfsiz(e.place)} ${ELON_BELGI}</b>\n\n${xavfsiz(e.text)}\n\n${xavfsiz(e.leaderName)}`
    let tartib = 0
    for (const c of await elonOluvchilar(e.place, typeof e.leaderChat === 'number' ? e.leaderChat : e.leaderChat.id)) {
      // guvohnoma e’lon ketayotganda bekor qilinsa, tarqatish to‘xtaydi
      if (tartib++ % 25 === 0) {
        const y = await amaldagiYetakchi(e.place)
        if (!y || yetakchiChati(y) !== (typeof e.leaderChat === 'number' ? e.leaderChat : e.leaderChat.id)) break
      }
      const kalit = `elon:${id}:${c.id}`
      const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${kalit}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
      if (!band.rows.length) continue
      await sekin()
      const yubor = () => tg('sendMessage', { chat_id: c.chatId, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[{ text: 'Yetakchimga yozish', callback_data: 'y:yoz' }], [{ text: 'E’lonlarni o‘chirish', callback_data: 'y:elon:yoq' }]] } })
      try {
        await yubor().catch(async (x) => {
          if (!(x instanceof TgXato && x.kod === 429)) throw x
          await new Promise((r) => setTimeout(r, 5000)) // Telegram cheklovi: kutib, bir marta qayta
          return yubor()
        })
        await d.execute(sql`UPDATE "leader_posts" SET "sent" = "sent" + 1, "updated_at" = now() WHERE "id" = ${id}`)
      } catch (x) {
        if (x instanceof TgXato && x.kod === 403) await blokXatosi(Number(c.id), x)
        else logError('yetakchi-elon', x)
        if (vaqtincha(x)) {
          // aloqa uzilgan: shu odamning belgisi olinadi, e’lon keyingi daqiqalarda shu joydan davom etadi
          await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${kalit}`)
          await d.execute(sql`UPDATE "leader_posts" SET "updated_at" = now() WHERE "id" = ${id}`)
          return
        }
      }
    }
    await d.execute(sql`UPDATE "leader_posts" SET "status" = 'tugadi', "updated_at" = now() WHERE "id" = ${id}`)
  } catch (e) {
    logError('yetakchi-elon', e)
  } finally {
    ketmoqda.delete(id)
  }
}

/** Har daqiqada: server qayta ishga tushgani uchun to‘xtab qolgan e’lon davom ettiriladi */
export async function elonDavom(): Promise<void> {
  const r = await (await drizzle()).execute(sql`SELECT "id" FROM "leader_posts" WHERE "status" = 'ketmoqda' AND "updated_at" < now() - interval '2 minutes' LIMIT 5`)
  for (const x of r.rows) void elonTarqat(Number(x.id)) // kutilmaydi: boshqa eslatmalar to‘xtab qolmasin
}
