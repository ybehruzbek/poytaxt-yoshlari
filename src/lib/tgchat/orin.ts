import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { fakultetNomi, toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, fakultetTogri } from '@/lib/guvohnoma/lavozim'
import { amaldagiYetakchi, yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { SITE } from '@/lib/seo'
import { bandTosigi, darajasi, joyAlmashtir, joyiOzgaradi } from '@/lib/yetakchi/orin'
import { kabinetTugmasi } from '@/lib/yetakchi/suhbat'
import { orinEgasi, ottFakultetlari } from '@/lib/yetakchi/tuzatish'
import { yoriqnoma } from '@/lib/yetakchi/yoriqnoma'
import type { Officer, TgChat } from '@/payload-types'

import { botYoqilgan, tg } from './api'
import { xabarBer } from './guvohnoma'
import { db, drizzle, yoz } from './yozish'

/**
 * Yetakchi bitta o‘ringa ikki koordinatorni tasdiqlagan bo‘lsa, bot undan aniqlik so‘raydi va u javobini shu yerning o‘zida beradi:
 * birini boshqa fakultetga (yo‘nalish koordinatori bo‘lsa, fakultet darajasiga) o‘tkazadi yoki tasdig‘ini qaytarib oladi.
 * Tugmalar: o:b|s|t|x|ok|r|rh:<koordinator>[:<ikkinchisi yoki tanlov>]. Holat `ariza_holat.orin`da turadi.
 */
type Orin = { id: number; r: number; l: string[]; faculty?: string; kut?: boolean; at: number }
type Tugma = ReturnType<typeof kabinetTugmasi>
const KUTISH = 24 * 3600_000
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `o:${d}` })
const kabinet = () => kabinetTugmasi('Kabinetda to‘g‘rilash', `${SITE}/uz/yetakchi/koordinatorlar`)

const holat = (c: TgChat): Orin | null => (c.arizaHolat as { orin?: Orin } | null)?.orin ?? null
async function holatQoy(c: TgChat, orin: Orin | null): Promise<void> {
  c.arizaHolat = (orin ? { orin } : null) as never
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "ariza_holat" = ${orin ? JSON.stringify({ orin }) : null}::jsonb WHERE "id" = ${c.id}`)
}
async function korsat(chat: TgChat, msg: number | undefined, text: string, tugmalar: Tugma[][]): Promise<void> {
  const x = { chat_id: chat.chatId, text, reply_markup: { inline_keyboard: tugmalar }, link_preview_options: { is_disabled: true } }
  if (msg)
    try {
      return void (await tg('editMessageText', { ...x, message_id: msg }))
    } catch (e) {
      if (/not modified/i.test(String((e as Error)?.message))) return
    }
  await tg('sendMessage', x)
}
const top = async (id: number) => (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
/** Hali ham bir o‘rindagi ikki koordinator: `a` — hozir so‘ralayotgani, `b` — ikkinchisi */
async function juft(y: Officer, id: number, r?: number): Promise<{ a: Officer; b: Officer } | null> {
  const a = await top(id)
  if (!a || a.place !== y.place || !(joyiOzgaradi(a) || (a.status === 'qabul' && a.certNo && !a.certRevokedAt))) return null
  const e = await orinEgasi(await drizzle(), a.id, a.place, a.post, a.unit ?? '')
  const b = e && (r === undefined || e.id === r) ? await top(e.id) : null
  return b ? { a, b } : null
}

const kim = (o: Officer) => `${o.name}\n${o.certNo ? `Guvohnoma berilgan: ${o.certNo}` : 'Arizasini tasdiqlagansiz, guvohnoma hali berilmagan'}`
const qisqa = (o: Officer) => `${o.lastName} ${o.firstName}`
function savol(a: Officer, b: Officer): { text: string; tugmalar: Tugma[][] } {
  const [x, y] = a.certNo && !b.certNo ? [a, b] : b.certNo && !a.certNo ? [b, a] : a.id < b.id ? [a, b] : [b, a]
  const yon = a.post === 'yonalish'
  const text = [
    `Bitta o‘ringa ikki koordinator tasdiqlangan: ${toliqNom(a)}${yon ? '' : ` (${a.place})`}.`,
    `1. ${kim(x)}\n\n2. ${kim(y)}`,
    yon
      ? `${darajasi('yonalish', a.place)}da har bir yo‘nalishga bitta koordinator belgilanadi, u yoshlar kengashi a’zosi hisoblanadi. Faqat bitta fakultetda shu yo‘nalishga mas’ul bo‘lgan koordinator fakultet darajasida, fakulteti ko‘rsatilgan holda belgilanadi.`
      : 'Bu o‘ringa bitta koordinator belgilanadi. Ikkinchisining fakulteti, yo‘nalishi yoki darajasi boshqa bo‘lishi mumkin.',
    yon ? 'Qaysi biri fakultet darajasida faoliyat yuritadi? Uni tanlang, keyin fakultetini belgilaysiz.' : 'Qaysi birining fakulteti boshqa? Uni tanlang, keyin fakultetini belgilaysiz. Yo‘nalishi yoki darajasi boshqa bo‘lsa, kabinetda to‘g‘rilang.',
    'Aniqlik kiritilgandan so‘ng, qolgan guvohnoma beriladi.',
  ].join('\n\n')
  const qator = (o: Officer, i: number, r: Officer) => [cb(`${i}. ${qisqa(o)}: ${yon ? 'fakultet darajasi' : 'fakulteti boshqa'}`, `s:${o.id}:${r.id}`)]
  const rad = (o: Officer, i: number, r: Officer) => (o.certNo ? [] : [[cb(`${i}. ${qisqa(o)}: koordinator emas`, `r:${o.id}:${r.id}`)]])
  return { text, tugmalar: [qator(x, 1, y), qator(y, 2, x), ...rad(x, 1, y), ...rad(y, 2, x), [kabinet()]] }
}

/** Yangi to‘qnashuv haqida yetakchiga bir marta yoziladi */
export async function orinXabarlari(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21) return 0
  const d = await drizzle()
  const l = (await d.execute(sql`SELECT "id" FROM "officers" WHERE "status" = 'yangi' AND "leader_review" = 'ha' AND "cert_no" IS NULL AND "post" IN ('fakultet', 'yonalish', 'fakyonalish') ORDER BY "id" LIMIT 200`)).rows as { id: number }[]
  let n = 0
  for (const { id } of l) {
    const a = await top(id)
    if (!a || !(await bandTosigi(a))) continue
    const y = await amaldagiYetakchi(a.place)
    const chat = typeof y?.tgChat === 'object' ? y.tgChat : y?.tgChat ? await (await db()).findByID({ collection: 'tg-chats', id: y.tgChat, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!y || !chat || chat.blocked) continue
    const j = await juft(y, a.id)
    if (!j) continue
    const [p, q] = [j.a.id, j.b.id].sort((s, t) => s - t)
    const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`orin:${p}:${q}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    try {
      const { text, tugmalar } = savol(j.a, j.b)
      const m = await tg<{ message_id: number }>('sendMessage', { chat_id: chat.chatId, text, reply_markup: { inline_keyboard: tugmalar }, link_preview_options: { is_disabled: true } })
      await yoz(chat.id, { dir: 'out', text, key: `${chat.chatId}:${m.message_id}` })
      n++
    } catch (e) {
      logError('telegram-orin', e)
    }
  }
  return n
}

const fakultetSora = (chat: TgChat, a: Officer, h: Orin, msg?: number, xato = '') =>
  korsat(
    chat,
    msg,
    [xato, `${a.name}\n\nFakultetini tanlang${h.l.length ? '. Ro‘yxatda bo‘lmasa, “Boshqa fakultet” tugmasini bosing' : ''}.`].filter(Boolean).join('\n\n'),
    [...h.l.map((f, i) => [cb(f, `t:${a.id}:${i}`)]), [cb('Boshqa fakultet', `x:${a.id}`)], [cb('Orqaga', `b:${h.id}:${h.r}`)]],
  )
const joyi = (a: Officer, faculty: string) => ({ post: a.post === 'yonalish' ? ('fakyonalish' as const) : a.post, direction: a.direction ?? '', faculty })
const tasdiqSora = (chat: TgChat, a: Officer, h: Orin, msg?: number) =>
  korsat(chat, msg, `Tekshiring:\n\n${a.name}\n${toliqNom({ ...joyi(a, h.faculty!), place: a.place })}\n\n${a.certNo ? 'Saqlansa, yangilangan guvohnoma koordinatorning Telegramiga yuboriladi.' : 'Saqlansa, guvohnoma shu ma’lumot bilan beriladi.'}`, [[cb('Saqlash', `ok:${a.id}`)], [cb('Boshqa fakultetni tanlash', `s:${a.id}:${h.r}`)]])
const HAL = 'Bu masala hal qilingan, boshqa amal talab etilmaydi.'

export async function orinTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  const m = /^o:(b|s|t|x|ok|r|rh):(\d{1,9})(?::(\d{1,9}))?$/.exec(data)
  if (!m) return undefined
  const y = await yetakchiByChat(chat.id)
  if (!y) return 'Bu amal faqat amaldagi yoshlar yetakchisi uchun.'
  const [, amal, xom, ikki] = m
  const id = Number(xom)
  const j = await juft(y, id, ['b', 's', 'r', 'rh'].includes(amal) ? Number(ikki) : undefined)
  if (!j) return void (await holatQoy(chat, null), await korsat(chat, msg, HAL, []))
  const { a, b } = j
  if (amal === 'b') {
    const s = savol(a, b)
    return void (await holatQoy(chat, null), await korsat(chat, msg, s.text, s.tugmalar))
  }
  if (amal === 's') {
    // tugma matni va soni chegarali; hozirgi fakulteti taklif qilinmaydi
    const l = (await ottFakultetlari(a.place)).filter((f) => f !== fakultetNomi(a.faculty ?? '')).slice(0, 30)
    const h: Orin = { id: a.id, r: b.id, l, at: Date.now() }
    await holatQoy(chat, h)
    return void (await fakultetSora(chat, a, h, msg))
  }
  if (amal === 'r') return void (await korsat(chat, msg, `${a.name} koordinator etib belgilanmaganini tasdiqlaysizmi?\n\nTasdig‘ingiz bekor qilinadi, ariza bo‘yicha rad javobingiz Kengashga yuboriladi.`, [[cb('Ha, koordinator emas', `rh:${a.id}:${b.id}`)], [cb('Orqaga', `b:${a.id}:${b.id}`)]]))
  if (amal === 'rh') {
    const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "leader_review" = 'yoq', "leader_note" = 'Yetakchi botda aniqlik kiritdi: bu o‘ringa boshqa koordinator belgilangan', "leader_review_at" = now(), "updated_at" = now() WHERE "id" = ${a.id} AND "place" = ${y.place} AND "status" = 'yangi' AND "leader_review" = 'ha' AND "cert_no" IS NULL RETURNING "id"`)
    return void (await korsat(chat, msg, r.rows.length ? `Rad javobingiz Kengashga yuborildi: ${a.name}.` : HAL, []))
  }
  const h = holat(chat)
  if (!h || h.id !== id || Date.now() - h.at > KUTISH) {
    const s = savol(a, b)
    return void (await korsat(chat, msg, s.text, s.tugmalar))
  }
  if (amal === 'x') {
    await holatQoy(chat, { ...h, kut: true, at: Date.now() })
    return void (await korsat(chat, msg, `${a.name}\n\nFakulteti nomini yozing, masalan: Menejment fakulteti.`, [[cb('Orqaga', `s:${a.id}:${h.r}`)]]))
  }
  if (amal === 't') {
    const faculty = h.l[Number(ikki)]
    if (!faculty) return undefined
    const yangi = { ...h, faculty, kut: false, at: Date.now() }
    await holatQoy(chat, yangi)
    return void (await tasdiqSora(chat, a, yangi, msg))
  }
  if (!h.faculty) return void (await fakultetSora(chat, a, h, msg))
  const r = await joyAlmashtir(y, a.id, joyi(a, h.faculty), (f) => void f().catch((e) => logError('telegram-orin', e)))
  if (!r.ok) return void (await fakultetSora(chat, a, h, msg, r.message))
  await holatQoy(chat, null)
  await korsat(chat, msg, r.message, [])
  return 'Saqlandi'
}

/** Ro‘yxatda yo‘q fakultet nomi yozilganda */
export async function orinMatni(chat: TgChat, xom: string): Promise<boolean> {
  const h = holat(chat)
  if (!h?.kut || !xom || xom.startsWith('/') || Date.now() - h.at > KUTISH) return false
  const y = await yetakchiByChat(chat.id)
  const j = y && (await juft(y, h.id))
  if (!j) return (await holatQoy(chat, null), false)
  const faculty = xom.length > 120 ? xom : fakultetNomi(toJoriyAlifbo(xom.trim().replace(/\s+/g, ' ')))
  if (!fakultetTogri(faculty)) return (await fakultetSora(chat, j.a, h, undefined, `Nomini lotin yozuvida, nuqta va havolasiz yozing (${FAKULTET_MAX} belgigacha).`), true)
  const yangi = { ...h, faculty, kut: false, at: Date.now() }
  await holatQoy(chat, yangi)
  return (await tasdiqSora(chat, j.a, yangi), true)
}

/* ---------- Yo‘riqnoma ---------- */

export async function yoriqnomaYubor(chat: number): Promise<void> {
  const l = yoriqnoma(await materialYoqilgan())
  for (const [i, matn] of l.entries()) await xabarBer(chat, matn, i === l.length - 1 ? [kabinetTugmasi('Koordinatorlar bo‘limini ochish', `${SITE}/uz/yetakchi/koordinatorlar`) as never] : [])
}
/** Har bir yetakchiga bir marta: kabinet ochilganda yoki (avval ochilganlarga) taymerdan */
export async function yoriqnomaBer(id: number, chat: number): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`yoriqnoma:${id}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  if (!r.rows.length) return false
  await yoriqnomaYubor(chat)
  return true
}
// kalitlar 30 kundan keyin tozalanadi: bir martalik tarqatish undan oldin butunlay to‘xtaydi
const TUGASH = '2027-01-10T00:00:00+05:00'
export async function yoriqnomaTarqat(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21 || Date.now() > Date.parse(TUGASH)) return 0
  const l = (await (await drizzle()).execute(sql`SELECT o."id", o."tg_chat_id" AS chat FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND c."blocked" IS NOT TRUE
    WHERE o."post" = 'yetakchi' AND o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND o."kabinet_at" IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = 'yoriqnoma:' || o."id") ORDER BY o."id" LIMIT 5`)).rows as { id: number; chat: number }[]
  let n = 0
  for (const o of l) if (await yoriqnomaBer(o.id, o.chat)) n++
  return n
}
