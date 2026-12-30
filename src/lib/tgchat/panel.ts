import 'server-only'

import { createHmac, timingSafeEqual } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { panelYoli } from '@/lib/boshqaruv/panel-yoli'
import type { TgChat, User } from '@/payload-types'

import { botYoqilgan, tg } from './api'
import { db, drizzle, matnYubor } from './yozish'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
/** /panel; xodimlar ko‘pincha /admin yoki /admin_panel deb yozadi */
export const PANEL_BUYRUQ = /^\/(?:panel|admin(?:[_ -]?panel)?)(?:@\w+)?\s*$/i

const manzil = (yol: string) => `${SITE}/boshqaruv/tg?yol=${encodeURIComponent(panelYoli(yol))}`
/** Telegram ichida ochiladigan tugma (Mini App faqat https’da ishlaydi; lokalda oddiy havola) */
export const panelTugmasi = (text: string, yol: string) => ({ text, ...(SITE.startsWith('https://') ? { web_app: { url: manzil(yol) } } : { url: manzil(yol) }) })

export async function xodimTop(tgId: string): Promise<User | null> {
  return (await (await db()).find({ collection: 'users', where: { tgId: { equals: tgId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}

/** /panel: faqat hisobi bog‘langan xodimga ochiladi */
export async function panelXabari(chat: TgChat): Promise<void> {
  if (!(await xodimTop(chat.chatId))) return matnYubor(chat, 'Bu Telegram hisobi boshqaruv paneliga bog‘lanmagan. Buyruq faqat Kengash xodimlari uchun.\n\nXodim bo‘lsangiz, panelga brauzerda parol bilan kiring va “Hisobim” sahifasidagi “Panel Telegram botda” bo‘limida hisobingizni bog‘lang.')
  await tg('sendMessage', { chat_id: chat.chatId, text: 'Boshqaruv paneli shu yerning o‘zida ochiladi.', reply_markup: { inline_keyboard: [[panelTugmasi('Boshqaruv paneli', '/boshqaruv')]] } })
}

/** Yozish maydoni yonidagi doimiy tugma: bog‘langan xodimda “Panel”, uzilganda odatdagi menyu */
export async function menyuTugmasi(tgId: string, yoq: boolean): Promise<void> {
  const t = panelTugmasi('Panel', '/boshqaruv')
  await tg('setChatMenuButton', { chat_id: tgId, menu_button: yoq && 'web_app' in t ? { type: 'web_app', ...t } : { type: 'default' } })
}

const YOSH = 10 * 60
/** Imzosi to‘g‘ri ma’lumotning egasi. O‘zi hech narsani ochmaydi: muddati va bir martaligi initTekshir’da tekshiriladi */
export function imzoEgasi(init: string): { id: string; hash: string; sana: number } | null {
  // kalit bo‘lmasa imzoni tekshirib bo‘lmaydi: hech kim kirmaydi
  if (!botYoqilgan() || !init || init.length > 4096) return null
  const p = new URLSearchParams(init)
  const hash = p.get('hash') ?? ''
  p.delete('hash')
  const matn = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n')
  const kalit = createHmac('sha256', 'WebAppData').update(process.env.TG_CHAT_BOT_TOKEN!.trim()).digest()
  const togri = createHmac('sha256', kalit).update(matn).digest('hex')
  if (!/^[0-9a-f]{64}$/.test(hash) || !timingSafeEqual(Buffer.from(hash), Buffer.from(togri))) return null
  let id: unknown
  try {
    id = (JSON.parse(p.get('user') ?? '{}') as { id?: unknown }).id
  } catch {
    return null
  }
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) return null
  return { id: String(id), hash, sana: Number(p.get('auth_date')) }
}

/**
 * Mini App ochilganda Telegram beradigan ma’lumot: bot kaliti bilan imzolangan, soxtalashtirib bo‘lmaydi. 10 daqiqadan eskisi va
 * bir marta ishlatilgani qabul qilinmaydi. Qaytadi: Telegram foydalanuvchi raqami.
 */
export async function initTekshir(init: string): Promise<string | null> {
  const e = imzoEgasi(init)
  const farq = Date.now() / 1000 - (e?.sana ?? 0)
  if (!e || !(farq > -60 && farq < YOSH)) return null
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`panel:${e.hash}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  return r.rows.length ? e.id : null
}
