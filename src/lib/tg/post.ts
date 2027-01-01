/**
 * Saytdan Telegram kanalga yangilik yuborish (2026-11-28): trafikni saytga olib kelish uchun kanalga faqat
 * qisqa matn ketadi, tagida havola va “Saytda o‘qish” tugmasi — to'liq maqola saytda.
 *
 * Sozlamalar (.env):
 *   TG_BOT_TOKEN   — @BotFather bergan token; bot kanalga admin (xabar joylash + tahrirlash huquqi bilan)
 *   TG_POST_CHAT   — qayerga yuboriladi; bo'sh bo'lsa asosiy kanal (@poytaxtyoshlari_yi). Sinov uchun test kanal.
 * Token bo'lmasa funksiyalar xato qaytaradi, yangilik saytda baribir saqlanadi.
 *
 * Asosiy kanalga yuborilgan postning raqami yangilikning tgId maydoniga ham yoziladi. Kanaldan saytga
 * hech narsa olinmaydi (2026-12-15 dan).
 */
import fs from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import sharp from 'sharp'

import type { Media, News } from '@/payload-types'
import { NEWS_CATEGORIES } from '@/collections/News'
import { drizzle } from '@/lib/tgchat/yozish'

import { CHANNEL } from './channel'
import { footerHtml } from './footer'
import { yuborildi } from './ustun'

// Telegram localhost havolasini qabul qilmaydi — lokal sinovda TG_POST_SITE=https://yoshkent.uz beriladi
const SITE = (process.env.TG_POST_SITE || process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
const TOKEN = () => process.env.TG_BOT_TOKEN?.trim()
const CHAT = () => process.env.TG_POST_CHAT?.trim() || `@${CHANNEL}`
/** Asosiy kanalga yuborilyaptimi (test kanalga emas) — faqat shunda tgId yoziladi */
const isMainChannel = () => !process.env.TG_POST_CHAT?.trim() || CHAT().replace(/^@/, '') === CHANNEL

/** TG_POST=0 — kanalga yuborish butunlay o'chiriladi (favqulodda to'xtatish) */
export const tgPostEnabled = () => Boolean(TOKEN()) && process.env.TG_POST !== '0'

/** Telegram rasm izohi chegarasi — 1024 belgi */
const CAPTION_MAX = 1024
const MSG_MAX = 4096

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string)

/** Maqola havolasi: statistikada Telegram'dan kelganlar alohida ko'rinsin */
export const newsUrl = (slug: string) => `${SITE}/uz/yangiliklar/${slug}?utm_source=telegram&utm_medium=kanal`

const hashtag = (cat: string | null | undefined) => {
  const l = NEWS_CATEGORIES.find((c) => c.value === cat)?.label
  return l ? `#${l.replace(/[‘’'`]/g, '').replace(/\s+/g, '_')}` : ''
}

/** Kesish: so'z o'rtasida emas, oxiriga “…” */
const clip = (s: string, n: number) => {
  if (s.length <= n) return s
  const cut = s.slice(0, n - 1)
  const sp = cut.lastIndexOf(' ')
  return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:\s–—-]+$/, '') + '…'
}

/** Post matni (HTML): qalin sarlavha, qisqa matn, heshteg, havola. Rasm bo'lsa 1024 belgiga sig'diriladi. */
/** Telegram hisoblaydigan uzunlik: HTML teglarsiz, &amp; kabi belgilar bitta */
const visible = (html: string) => html.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt|quot);/g, '&').length

export function buildCaption(n: Pick<News, 'title' | 'excerpt' | 'tgText' | 'category' | 'slug'>, withPhoto: boolean) {
  const url = newsUrl(n.slug ?? '')
  const tag = hashtag(n.category)
  const head = `<b>${esc(n.title)}</b>`
  const tail = `\n\n👉 <a href="${esc(url)}">Batafsil — yoshkent.uz</a>${tag ? `\n\n${tag}` : ''}\n\n${footerHtml()}`
  const body = (n.tgText?.trim() || n.excerpt?.trim() || '').replace(/\n{3,}/g, '\n\n')
  // Telegram chegarasi ko'rinadigan matnga qo'llanadi (teglar va havolalar hisobga kirmaydi)
  const room = (withPhoto ? CAPTION_MAX : MSG_MAX) - visible(head) - visible(tail) - 4
  const text = body && room > 40 ? `\n\n${esc(clip(body, room))}` : ''
  return `${head}${text}${tail}`
}

const keyboard = (slug: string) => ({ inline_keyboard: [[{ text: '📖 Saytda to‘liq o‘qish', url: newsUrl(slug) }]] })

type TgResp<T> = { ok: boolean; result?: T; description?: string }

async function call<T>(method: string, body: FormData | Record<string, unknown>): Promise<T> {
  const isForm = body instanceof FormData
  const res = await fetch(`https://api.telegram.org/bot${TOKEN()}/${method}`, {
    method: 'POST',
    headers: isForm ? undefined : { 'Content-Type': 'application/json' },
    body: isForm ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(30_000),
  })
  const json = (await res.json().catch(() => ({ ok: false, description: `HTTP ${res.status}` }))) as TgResp<T>
  if (!json.ok || json.result === undefined) throw new Error(tgError(json.description))
  return json.result
}

/** Telegram xatosini xodim tushunadigan tilga */
function tgError(d = '') {
  if (/unauthorized/i.test(d)) return 'Bot tokeni noto‘g‘ri yoki o‘chirilgan'
  if (/chat not found/i.test(d)) return 'Kanal topilmadi — bot kanalga qo‘shilmagan'
  if (/not enough rights|need administrator|have no rights/i.test(d)) return 'Botda kanalga yozish huquqi yo‘q — uni kanal admini qiling'
  if (/message is not modified/i.test(d)) return 'O‘zgarish yo‘q — post allaqachon shu ko‘rinishda'
  if (/message to edit not found/i.test(d)) return 'Kanaldagi post topilmadi (o‘chirilgan bo‘lishi mumkin)'
  return `Telegram xatosi: ${d || 'javob yo‘q'}`
}

/** Asosiy rasm: diskdagi faylni JPEG ga (Telegram uchun eng ishonchli) o'girib yuklash */
async function photoFile(img: News['image']): Promise<Blob | null> {
  if (!img || typeof img !== 'object') return null
  const m = img as Media
  const name = m.sizes?.hero?.filename || m.filename
  if (!name) return null
  try {
    const buf = await fs.readFile(path.join(process.cwd(), 'media', name))
    const jpg = await sharp(buf).rotate().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer()
    return new Blob([new Uint8Array(jpg)], { type: 'image/jpeg' })
  } catch {
    return null
  }
}

export type TgResult = { ok: true; messageId: number; url: string } | { ok: false; message: string }

const postLink = (id: number) => (isMainChannel() ? `https://t.me/${CHANNEL}/${id}` : '')

/** Hozir yuborilayotgan yangiliklar — xodim tugmasi va taymer bir vaqtda ikki marta yubormasin */
const sending = new Set<number>()
/** Kanalga ketgan, lekin “yuborildi” belgisi bazaga yozilmay qolgan yangiliklar — qayta yuborilmaydi */
const sentUnsaved = new Map<number, number>()
/** Taymer urinishlari (xato bo'lsa) — har yangilik uchun ko'pi bilan 3 marta */
const attempts = new Map<number, number>()
const MAX_ATTEMPTS = 3

/** Yangilikni kanalga yuborish (bir marta). Muvaffaqiyatli bo'lsa tgSentAt, tgMessageId (va tgId) yoziladi. */
export async function sendNewsToChannel(payload: Payload, id: number, /** xodim o‘zi bosdi: yarim yo‘lda uzilgan eski urinish 10 daqiqadan keyin to‘siq bo‘lmaydi */ qolda = false): Promise<TgResult> {
  if (!tgPostEnabled()) return { ok: false, message: 'Telegram bot ulanmagan (TG_BOT_TOKEN yo‘q)' }
  if (sending.has(id)) return { ok: false, message: 'Yuborilmoqda…' }
  if (sentUnsaved.has(id)) return { ok: false, message: 'Post kanalga yuborilgan, lekin saytda belgilanmay qoldi — qayta yuborilmaydi' }
  sending.add(id)
  try {
    return await send(payload, id, qolda)
  } finally {
    sending.delete(id)
  }
}

/**
 * Yuborishdan oldin bazada band qilinadi: sayt yangilanayotganda eski va yangi nusxa bir vaqtda ishlasa ham post bir marta chiqadi.
 * Telegram rad etsa, band bo‘shatiladi. Server yuborish paytida o‘chib qolsa, band qoladi va taymer qayta yubormaydi: post chiqqan bo‘lishi mumkin.
 */
const bandKaliti = (id: number) => `kanal:${id}`
async function bandQil(id: number, qolda: boolean): Promise<boolean> {
  const d = await drizzle()
  if (qolda) await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${bandKaliti(id)} AND "created_at" < now() - interval '10 minutes'`)
  return (await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${bandKaliti(id)}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)).rows.length > 0
}
const bandniBoshat = async (id: number) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${bandKaliti(id)}`))

async function send(payload: Payload, id: number, qolda: boolean): Promise<TgResult> {
  const n = (await payload.findByID({ collection: 'news', id, depth: 1, locale: 'uz', overrideAccess: true })) as News
  if (n._status !== 'published') return { ok: false, message: 'Avval yangilikni e’lon qiling' }
  // sahifa hali saytda yo‘q: posting havolasi 404 ochardi. Vaqti kelganda sendDue o‘zi yuboradi
  if (Date.parse(n.publishedAt) > Date.now()) return { ok: false, message: 'Yangilik sanasi hali kelmagan — belgilangan vaqtda kanalga avtomatik yuboriladi' }
  if (n.tgSentAt) return { ok: false, message: 'Bu yangilik kanalga allaqachon yuborilgan' }
  if (n.tgId && !n.tgMessageId) return { ok: false, message: 'Bu yangilik kanaldan olingan — qayta yuborilmaydi' }
  if (!(await bandQil(id, qolda))) return { ok: false, message: 'Yuborish boshlangan edi, natijasi noma’lum. Kanalni tekshiring: post chiqmagan bo‘lsa, 10 daqiqadan keyin qayta bosing' }
  try {
    const photo = await photoFile(n.image)
    let msg: { message_id: number }
    if (photo) {
      const fd = new FormData()
      fd.set('chat_id', CHAT())
      fd.set('photo', photo, 'rasm.jpg')
      fd.set('caption', buildCaption(n, true))
      fd.set('parse_mode', 'HTML')
      fd.set('reply_markup', JSON.stringify(keyboard(n.slug ?? '')))
      msg = await call('sendPhoto', fd)
    } else {
      msg = await call('sendMessage', {
        chat_id: CHAT(),
        text: buildCaption(n, false),
        parse_mode: 'HTML',
        reply_markup: keyboard(n.slug ?? ''),
        link_preview_options: { url: newsUrl(n.slug ?? ''), prefer_large_media: true },
      })
    }
    // post kanalga ketdi — endi “yuborildi” belgisini yozamiz; bu bosqich xato bersa ham qayta yuborilmaydi
    try {
      await yuborildi(payload, id, msg.message_id, isMainChannel())
    } catch (e) {
      sentUnsaved.set(id, msg.message_id)
      payload.logger.error(`[telegram] ${id} kanalga yuborildi (post ${msg.message_id}), lekin belgisi saqlanmadi: ${(e as Error).message}`)
    }
    return { ok: true, messageId: msg.message_id, url: postLink(msg.message_id) }
  } catch (e) {
    // javob kutib qolingan bo‘lsa, post chiqqan bo‘lishi mumkin: band qoladi, taymer uni ikkinchi marta yubormaydi
    if ((e as Error).name !== 'TimeoutError') await bandniBoshat(id).catch(() => null)
    return { ok: false, message: (e as Error).message }
  }
}

/** Yangilik tahrirlangach kanaldagi post matnini yangilash */
export async function updateChannelPost(payload: Payload, id: number): Promise<TgResult> {
  if (!tgPostEnabled()) return { ok: false, message: 'Telegram bot ulanmagan (TG_BOT_TOKEN yo‘q)' }
  const n = (await payload.findByID({ collection: 'news', id, depth: 1, locale: 'uz', overrideAccess: true })) as News
  if (!n.tgMessageId) return { ok: false, message: 'Bu yangilik saytdan kanalga yuborilmagan' }
  const withPhoto = Boolean(n.image)
  try {
    await call(withPhoto ? 'editMessageCaption' : 'editMessageText', {
      chat_id: CHAT(),
      message_id: n.tgMessageId,
      [withPhoto ? 'caption' : 'text']: buildCaption(n, withPhoto),
      parse_mode: 'HTML',
      reply_markup: keyboard(n.slug ?? ''),
    })
    return { ok: true, messageId: n.tgMessageId, url: postLink(n.tgMessageId) }
  } catch (e) {
    return { ok: false, message: (e as Error).message }
  }
}

/**
 * Vaqti kelgan yangiliklarni yuborish (sana kelajakka qo'yilganlar uchun): e'lon qilingan, “yuborish” belgilangan,
 * hali yuborilmagan, kanaldan olinmagan va sanasi oxirgi 2 kun ichida. Taymerdan (auto.ts) chaqiriladi.
 */
export async function sendDue(payload: Payload): Promise<number> {
  if (!tgPostEnabled()) return 0
  const now = new Date()
  const res = await payload.find({
    collection: 'news',
    where: {
      and: [
        { _status: { equals: 'published' } },
        { tgSend: { equals: true } },
        { tgSentAt: { exists: false } },
        { tgId: { exists: false } },
        { publishedAt: { less_than_equal: now.toISOString() } },
        { publishedAt: { greater_than: new Date(now.getTime() - 2 * 86400_000).toISOString() } },
      ],
    },
    limit: 5,
    depth: 0,
    overrideAccess: true,
  })
  let n = 0
  for (const d of res.docs) {
    const k = attempts.get(d.id) ?? 0
    if (k >= MAX_ATTEMPTS || sentUnsaved.has(d.id)) continue
    const r = await sendNewsToChannel(payload, d.id)
    if (r.ok) {
      n++
      attempts.delete(d.id)
    } else {
      attempts.set(d.id, k + 1)
      payload.logger.warn(`[telegram] ${d.id} yuborilmadi (${k + 1}/${MAX_ATTEMPTS}): ${r.message}`)
    }
  }
  return n
}
