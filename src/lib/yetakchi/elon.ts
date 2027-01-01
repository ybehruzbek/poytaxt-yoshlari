import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { botYoqilgan, sekin, tg, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { LeaderPost, Officer } from '@/payload-types'

import { elonOluvchilar, yetakchiChati } from './azolar'
import { ELON_BELGI } from './elon-belgisi'
import { blokXatosi } from '@/lib/tgchat/blok'

export const ELON_MAX = 1500
/** Fayl bilan yuborilganda matn uning izohi bo‘ladi: Telegram izohga 1024 belgidan ortiq qabul qilmaydi (sarlavha va ism ham shunga kiradi) */
export const ELON_FAYL_MAX = 700
export type ElonFayl = { id: string; nom?: string; tur: 'rasm' | 'fayl' | 'video' }
type Mijoz = Pick<LeaderPost, 'place' | 'leaderName' | 'text'>
const AMAL = { rasm: ['sendPhoto', 'photo'], video: ['sendVideo', 'video'], fayl: ['sendDocument', 'document'] } as const
/** A’zoga boradigan ko‘rinish: sarlavha, matn va yetakchining ismi */
const elonMatni = (e: Mijoz) => [`<b>${xavfsiz(e.place)} ${ELON_BELGI}</b>`, e.text && xavfsiz(e.text), xavfsiz(e.leaderName)].filter(Boolean).join('\n\n')
export function elonXabari(chatId: string, e: Mijoz, f: ElonFayl | null, reply_markup?: unknown): [string, Record<string, unknown>] {
  const umumiy = { chat_id: chatId, parse_mode: 'HTML', ...(reply_markup ? { reply_markup } : {}) }
  if (!f) return ['sendMessage', { ...umumiy, text: elonMatni(e), link_preview_options: { is_disabled: true } }]
  const [amal, maydon] = AMAL[f.tur]
  return [amal, { ...umumiy, [maydon]: f.id, caption: elonMatni(e) }]
}

type Yuborilgan = { photo?: { file_id: string }[]; video?: { file_id: string }; document?: { file_id: string } }
/**
 * Kabinetdan yuklangan fayl avval yetakchining o‘ziga boradi: a’zolar nimani olishini ko‘radi, bot esa faylning raqamini oladi.
 * Keyin hammaga shu raqam yuboriladi, faylning o‘zi serverda saqlanmaydi.
 */
export async function elonYukla(y: Officer, chatId: string, text: string, f: { data: Buffer; nom: string; mime: string; rasm: boolean }): Promise<ElonFayl> {
  const yubor = async (tur: ElonFayl['tur']): Promise<ElonFayl> => {
    const [amal, maydon] = AMAL[tur]
    const fd = new FormData()
    fd.set('chat_id', chatId)
    fd.set('caption', elonMatni({ place: y.place, leaderName: y.name, text }))
    fd.set('parse_mode', 'HTML')
    if (tur === 'video') fd.set('supports_streaming', 'true')
    fd.set(maydon, new Blob([new Uint8Array(f.data)], { type: f.mime }), f.nom)
    await sekin()
    const r = await tg<Yuborilgan>(amal, fd, 60_000)
    // Telegram faylni o‘zi boshqa turga o‘tkazishi mumkin (ovozsiz video — hujjat): qaysi turda qabul qilgani yoziladi
    const id = r.photo?.at(-1)?.file_id ?? r.video?.file_id ?? r.document?.file_id
    if (!id) throw new TgXato(0, `${amal}: fayl raqami kelmadi`)
    return { id, nom: f.nom, tur: r.photo ? 'rasm' : r.video ? 'video' : 'fayl' }
  }
  const tur = f.rasm ? 'rasm' : f.mime.startsWith('video/') ? 'video' : 'fayl'
  try {
    return await yubor(tur)
  } catch (e) {
    // rasm yoki video sifatida qabul qilinmasa (masalan, juda uzun rasm), hujjat bo‘lib boradi
    if (tur === 'fayl' || !(e instanceof TgXato) || e.kod !== 400) throw e
    return yubor('fayl')
  }
}
const xavfsiz = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)

/** Kuniga uchtagacha: a’zolar botni bezor bo‘lib to‘xtatib qo‘ymasin. Bir vaqtda ikki marta bosilsa, kalit yagona bo‘lgani uchun bittasi o‘tadi */
export const ELON_KUNIGA = 3
export const ELON_TUGADI = 'Bugungi xabarlar soni tugadi. Keyingisini ertaga yuborishingiz mumkin.'
const kunKalitlari = (yc: number) => Array.from({ length: ELON_KUNIGA }, (_, i) => `${yc}:${bugunSana()}${i ? `:${i + 1}` : ''}`)
const kunSoni = async (kalitlar: string[]) => (await (await db()).count({ collection: 'leader-posts', where: { key: { in: kalitlar } }, overrideAccess: true })).totalDocs
/** Bugun yana yuborsa bo‘ladimi: fayl Telegramga yuklanishidan oldin tekshiriladi */
export const elonQoldi = async (y: Officer) => {
  const yc = yetakchiChati(y)
  return !!yc && (await kunSoni(kunKalitlari(yc))) < ELON_KUNIGA
}
export async function elonOch(y: Officer, text: string, f: ElonFayl | null = null): Promise<LeaderPost | null> {
  const yc = yetakchiChati(y)
  if (!yc) return null
  // aniq kalitlar bo‘yicha sanaladi: “5:…” qidirilganda “15:…” hisobga qo‘shilib ketmasin
  const kalitlar = kunKalitlari(yc)
  const soni = await kunSoni(kalitlar)
  if (soni >= ELON_KUNIGA) return null
  const key = kalitlar[soni]
  const r = await (await drizzle()).execute(sql`INSERT INTO "leader_posts" ("place", "leader_chat_id", "leader_name", "text", "file_id", "file_name", "file_kind", "status", "total", "sent", "key", "updated_at", "created_at")
    VALUES (${y.place}, ${yc}, ${y.name}, ${text}, ${f?.id ?? null}, ${f?.nom?.slice(0, 200) ?? null}, ${f?.tur ?? null}, 'ketmoqda', ${(await elonOluvchilar(y.place, yc)).length}, 0, ${key}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "id"`)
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
    const fayl: ElonFayl | null = e.fileId ? { id: e.fileId, nom: e.fileName ?? undefined, tur: e.fileKind ?? 'fayl' } : null
    const egasi = typeof e.leaderChat === 'number' ? e.leaderChat : e.leaderChat.id
    let [tartib, toxtadi] = [0, false]
    for (const c of await elonOluvchilar(e.place, egasi)) {
      // guvohnoma e’lon ketayotganda bekor qilinsa, tarqatish to‘xtaydi
      if (tartib++ % 25 === 0) {
        const y = await amaldagiYetakchi(e.place)
        if (!y || yetakchiChati(y) !== egasi) {
          toxtadi = true
          break
        }
      }
      const kalit = `elon:${id}:${c.id}`
      const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${kalit}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
      if (!band.rows.length) continue
      await sekin()
      const yubor = () => tg(...elonXabari(c.chatId, e, fayl, { inline_keyboard: [[{ text: 'Yetakchimga yozish', callback_data: 'y:yoz' }], [{ text: 'E’lonlarni o‘chirish', callback_data: 'y:elon:yoq' }]] }))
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
    // natija faqat e’lon oxiriga yetganda aytiladi: o‘rtada uzilib, keyin davom etgan bo‘lsa ham
    const t = (await d.execute(sql`UPDATE "leader_posts" p SET "status" = 'tugadi', "updated_at" = now() FROM "tg_chats" c WHERE p."id" = ${id} AND p."status" = 'ketmoqda' AND c."id" = p."leader_chat_id" RETURNING c."chat_id" AS chat, p."sent"::int AS bordi, p."total"::int AS jami`)).rows[0]
    if (t && !toxtadi) await tg('sendMessage', { chat_id: String(t.chat), text: `Xabar yetkazildi: ${t.bordi} / ${t.jami} kishi.` })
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
