import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { getFaqs } from '@/lib/cms/aloqa'
import { SITE } from '@/lib/seo'
import type { TgChat } from '@/payload-types'

import { tg, vaqtincha } from './api'
import { mosSavol } from './savol-mos'
import { db, drizzle, matnYubor, yoz, yozuvOchir } from './yozish'

/**
 * Ko‘p beriladigan savollar botda. Javoblar saytdagi “Savollar” sahifasi bilan bitta bazadan olinadi (panel: Savol va javoblar,
 * “Telegram botda ko‘rsatish” belgisi). Tugmalar: f:l — ro‘yxat, f:s:ID — javob, f:ok — javob topildi, f:x[:ID] — xodimga.
 */
type Savol = Awaited<ReturnType<typeof getFaqs>>['bot'][number]
type Tugma = { text: string; callback_data: string } | { text: string; url: string }

export const SAVOLLAR: Tugma = { text: 'Ko‘p beriladigan savollar', callback_data: 'f:l' }
const XODIMGA = 'Xodimga yozish'
export const XODIMGA_OTDI = 'Suhbatingiz Kengash xodimiga o‘tkazildi.'
/** Xodim oxirgi javobidan keyin suhbat shuncha vaqt “xodim bilan” hisoblanadi; xodim suhbatni yopsa, darhol tugaydi */
const XODIM_KUN = 7

const savollar = async () => (await getFaqs('uz')).bot
/** Tugma ma’lumoti 64 baytdan oshmaydi, shuning uchun savol qisqa kaliti bilan yuboriladi */
const kalit = (f: Savol) => f.id.slice(0, 40)
const topish = async (k: string) => (await savollar()).find((f) => kalit(f) === k) ?? null

const javobMatni = (f: Savol) => [f.q, '', f.a.join('\n\n'), ...(f.li ? ['', f.li.map((x) => `• ${x}`).join('\n')] : []), ...(f.oxiri ? ['', f.oxiri] : [])].join('\n').slice(0, 4000)
const batafsil = (f: Savol): Tugma[] => (f.more ? [{ text: 'Batafsil', url: `${SITE}/uz${f.more.href}` }] : [])

/** Ochiq turgan xabar almashadi: suhbat bir xil ro‘yxatlar bilan to‘lib ketmaydi. Almashtirib bo‘lmasa, yangisi yuboriladi */
async function korsat(chat: TgChat, msg: number | undefined, text: string, tugmalar: Tugma[][]): Promise<void> {
  const x = { chat_id: chat.chatId, text, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: tugmalar } }
  if (msg) {
    try {
      return void (await tg('editMessageText', { ...x, message_id: msg }))
    } catch (e) {
      if (/not modified/i.test(String((e as Error)?.message))) return
    }
  }
  await tg('sendMessage', x)
}

export async function savollarRoyxati(chat: TgChat, msg?: number): Promise<void> {
  const l = await savollar()
  await korsat(chat, msg, l.length ? 'Ko‘p beriladigan savollar. Savolingizni tanlang yoki uni shu yerga yozing.' : 'Savolingizni shu yerga yozing, Kengash xodimlari javob beradi.', [...l.map((f) => [{ text: f.q, callback_data: `f:s:${kalit(f)}` }]), [{ text: XODIMGA, callback_data: 'f:x' }]])
}

/** Suhbat xodimga o‘tadi: “javob kutmoqda” ro‘yxatiga tushadi va shundan keyin bot unda avtomatik javob bermaydi */
async function xodimga(chat: TgChat, f: Savol | null): Promise<void> {
  const izoh = f ? `Xodimga yozmoqchi. Savoli: ${f.q}` : 'Xodimga yozmoqchi'
  const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "kut_at" = now(), "unread" = COALESCE("unread", 0) + 1, "closed" = false, "last_text" = ${izoh}, "last_at" = now(), "yt_rejim" = NULL, "yt_rejim_at" = NULL WHERE "id" = ${chat.id} AND ("kut_at" IS NULL OR "closed" IS TRUE) RETURNING "id"`)
  if (r.rows.length) await yoz(chat.id, { dir: 'tizim', text: izoh })
  await matnYubor(chat, `${XODIMGA_OTDI} Savolingizni shu yerga yozing, javob ham shu yerga keladi.`)
}

/** Savollarga oid tugma bosildi. Qaytadi: ekranda qisqa ko‘rinadigan yozuv */
export async function savolTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  if (data === 'f:l') return void (await savollarRoyxati(chat, msg))
  const tozala = () => (msg ? tg('editMessageReplyMarkup', { chat_id: chat.chatId, message_id: msg, reply_markup: { inline_keyboard: [] } }).catch(() => null) : null)
  if (data === 'f:ok') {
    await tozala()
    return 'Javob foydali bo‘lganidan mamnunmiz'
  }
  const m = /^f:(s|x)(?::([a-z0-9-]{1,40}))?$/.exec(data)
  if (!m) return undefined
  const f = m[2] ? await topish(m[2]) : null
  if (m[1] === 'x') {
    await xodimga(chat, f)
    await tozala()
    return undefined
  }
  if (!f) return void (await savollarRoyxati(chat, msg)) // savol paneldan olib tashlangan
  await korsat(chat, msg, javobMatni(f), [batafsil(f), [{ text: 'Boshqa savollar', callback_data: 'f:l' }, { text: XODIMGA, callback_data: `f:x:${kalit(f)}` }]].filter((q) => q.length))
}

/** Xodim suhbatdami: savol xodimdan javob kutmoqda yoki xodim yaqinda yozgan. Yopilgan suhbat hisobga olinmaydi */
export async function xodimdami(chat: TgChat): Promise<boolean> {
  if (chat.closed) return false
  if (chat.kutAt) return true
  const r = await (await db()).count({ collection: 'tg-messages', where: { and: [{ chat: { equals: chat.id } }, { dir: { equals: 'out' } }, { by: { exists: true } }, { by: { not_like: 'raqam:' } }, { createdAt: { greater_than: new Date(Date.now() - XODIM_KUN * 86400_000).toISOString() } }] }, overrideAccess: true })
  return r.totalDocs > 0
}

/** Odam savolini o‘zi yozdi. Ro‘yxatdagi savolga aynan mos kelsa, javob yuboriladi (true); aks holda xabar xodimga boradi (false) */
export async function savolJavobi(chat: TgChat, matn: string, key: string): Promise<boolean> {
  const f = mosSavol(matn, await savollar())
  if (!f || (await xodimdami(chat))) return false
  // Telegram xabarni qayta yuborsa, ikkinchi javob ketmaydi
  if (!(await yoz(chat.id, { dir: 'in', text: matn, key, botda: true }))) return true
  const text = javobMatni(f)
  const x = await tg<{ message_id: number }>('sendMessage', {
    chat_id: chat.chatId,
    text,
    link_preview_options: { is_disabled: true },
    reply_markup: { inline_keyboard: [batafsil(f), [{ text: 'Javob topdim', callback_data: 'f:ok' }, { text: XODIMGA, callback_data: `f:x:${kalit(f)}` }]].filter((q) => q.length) },
  }).catch(async (e) => {
    if (vaqtincha(e)) await yozuvOchir(key) // javob bormadi: Telegram xabarni qayta yuborganda yana uriniladi
    throw e
  })
  await yoz(chat.id, { dir: 'out', text, key: `${chat.chatId}:${x.message_id}` })
  return true
}
