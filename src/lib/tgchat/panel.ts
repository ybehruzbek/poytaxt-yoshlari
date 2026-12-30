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
/**
 * Mini App ochilganda Telegram beradigan ma’lumot: bot kaliti bilan imzolangan, soxtalashtirib bo‘lmaydi. 10 daqiqadan eskisi va
 * bir marta ishlatilgani qabul qilinmaydi. Qaytadi: Telegram foydalanuvchi raqami.
 */
export async function initTekshir(init: string): Promise<string | null> {
  // kalit bo‘lmasa imzoni tekshirib bo‘lmaydi: hech kim kirmaydi
  if (!botYoqilgan() || !init || init.length > 4096) return null
  const p = new URLSearchParams(init)
  const hash = p.get('hash') ?? ''
  p.delete('hash')
  const matn = [...p].map(([k, v]) => `${k}=${v}`).sort().join('\n')
  const kalit = createHmac('sha256', 'WebAppData').update(process.env.TG_CHAT_BOT_TOKEN!.trim()).digest()
  const togri = createHmac('sha256', kalit).update(matn).digest('hex')
  if (!/^[0-9a-f]{64}$/.test(hash) || !timingSafeEqual(Buffer.from(hash), Buffer.from(togri))) return null
  const farq = Date.now() / 1000 - Number(p.get('auth_date'))
  if (!(farq > -60 && farq < YOSH)) return null
  let id: unknown
  try {
    id = (JSON.parse(p.get('user') ?? '{}') as { id?: unknown }).id
  } catch {
    return null
  }
  if (typeof id !== 'number' || !Number.isSafeInteger(id) || id < 1) return null
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`panel:${hash}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  return r.rows.length ? String(id) : null
}

type Yangi = { kalit: string; sarlavha: string; qatorlar: string[]; yol: string }
/** Bog‘langan xodimning o‘ziga yangi yozuvlar haqida bitta xabar. Kechasi (22:00–08:00) yuborilmaydi, ertalab yig‘ilib boradi */
export async function shaxsiyXabar(yangilar: (beri: string) => Promise<Yangi[]>, bandQil: (l: string[]) => Promise<Set<string>>, boshat: (l: string[]) => Promise<void>, soat: number): Promise<void> {
  if (soat >= 22 || soat < 8) return
  const xodimlar = (await (await db()).find({ collection: 'users', where: { and: [{ tgId: { exists: true } }, { tgXabar: { equals: true } }, { role: { in: ['admin', 'operator'] } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
  if (!xodimlar.length) return
  const hammasi = await yangilar(new Date(Date.now() - 86_400_000).toISOString())
  for (const x of xodimlar) {
    const kalit = (k: string) => `shaxsiy:${x.id}:${k}`
    // bog‘lanishdan oldin kelgan yozuvlar yuborilmaydi
    const l = Date.now() - Date.parse(x.tgAt ?? '') < 90_000 ? (await bandQil(hammasi.map((y) => kalit(y.kalit))), []) : hammasi
    const band = await bandQil(l.map((y) => kalit(y.kalit)))
    const yangi = l.filter((y) => band.has(kalit(y.kalit)))
    if (!yangi.length) continue
    const sanoq = new Map<string, number>()
    for (const y of yangi) sanoq.set(y.sarlavha, (sanoq.get(y.sarlavha) ?? 0) + 1)
    const [y] = yangi
    const text = yangi.length === 1 ? [y.sarlavha, ...y.qatorlar.filter(Boolean)].join('\n') : [`Yangi yozuvlar: ${yangi.length} ta`, ...[...sanoq].map(([t, n]) => `${t}: ${n}`)].join('\n')
    try {
      await tg('sendMessage', { chat_id: x.tgId, text: text.slice(0, 3500), reply_markup: { inline_keyboard: [[panelTugmasi(yangi.length === 1 ? 'Ochish' : 'Boshqaruv paneli', yangi.length === 1 ? y.yol : '/boshqaruv')]] } })
    } catch (e) {
      await boshat([...band])
      throw e
    }
  }
}
