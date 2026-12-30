import 'server-only'

import net from 'node:net'

import { yangiAlifboda } from './alifbo'
import { chatTili } from './til-kesh'

/**
 * Yozishmalar boti (Telegram Bot API). Kanalga yangilik yuboradigan botdan (TG_BOT_TOKEN) alohida:
 *   TG_CHAT_BOT_TOKEN — @BotFather bergan token. Bo‘lmasa, Telegram qismi saytda ko‘rinmaydi, qolgani ishlayveradi.
 *   TG_API            — faqat lokal sinov uchun soxta server manzili.
 */
// Node har bir manzilga ulanishni 0,25 soniya kutadi; serverdan Telegramgacha ba’zan 1 soniyadan oshadi va xabar yo‘qolardi
net.setDefaultAutoSelectFamilyAttemptTimeout(5000)

/** Ulanishning o‘zi bo‘lmagan (so‘rov yuborilmagan) xatolar: qayta urinilsa, xabar ikki marta bormaydi */
const ULANMADI = new Set(['ETIMEDOUT', 'ENETUNREACH', 'EHOSTUNREACH', 'ECONNREFUSED', 'EAI_AGAIN', 'ENOTFOUND', 'UND_ERR_CONNECT_TIMEOUT'])
export const ulanmadi = (e: unknown) => ULANMADI.has(String((e as { cause?: { code?: string } })?.cause?.code))

async function sorov(url: string, init: () => RequestInit): Promise<Response> {
  try {
    return await fetch(url, init())
  } catch (e) {
    if (!ulanmadi(e)) throw e
    await new Promise((r) => setTimeout(r, 500))
    return fetch(url, init())
  }
}

const TOKEN = () => process.env.TG_CHAT_BOT_TOKEN?.trim() ?? ''
const API = () => (process.env.NODE_ENV !== 'production' && process.env.TG_API?.trim()) || 'https://api.telegram.org'
/** Bot havolasining boshi: lokal sinovda soxta Telegram oynasi ochiladi, jonli saytda doim t.me */
export const havolaBoshi = () => (process.env.NODE_ENV !== 'production' && process.env.TG_API?.trim()) || 'https://t.me'

export const botYoqilgan = () => /^\d+:[\w-]{20,}$/.test(TOKEN())

export class TgXato extends Error {
  constructor(
    public kod: number,
    matn: string,
    /** 429: necha soniyadan keyin qayta urinish mumkin */
    public kut = 0,
  ) {
    super(matn)
    this.name = 'TgXato'
  }
}

/**
 * Telegram bir soniyada taxminan 30 ta xabar qabul qiladi. Chegaradan oshganda u necha soniya kutishni aytadi: xabar yo‘qolmaydi,
 * shu vaqtdan keyin qayta yuboriladi. Og‘ir fayllar oldindan sekinlatiladi (`sekin`), tasdiqlash kodlariga doim joy qoladi.
 */
const URINISH = 4
const FAYL_ORASI = 80
let faylVaqti = 0
let toxtat = 0
const kutib = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
export async function sekin(): Promise<void> {
  const now = Date.now()
  faylVaqti = Math.max(now, faylVaqti + FAYL_ORASI, toxtat)
  if (faylVaqti > now) await kutib(faylVaqti - now)
}

/** Xabar aniq yetib bormagan vaqtinchalik uzilish: keyinroq qayta yuborsa bo‘ladi, ikki marta bormaydi */
export const vaqtincha = (e: unknown) => e instanceof TgXato && (e.kod === 429 || e.kod >= 500 || ulanmadi(e))

/** Bot API amali. Xato matnida token bo‘lmaydi. */
export async function tg<T = unknown>(amal: string, body?: Record<string, unknown> | FormData, kutish = 20_000): Promise<T> {
  const b = yangiAlifboda(body, await chatTili(body))
  for (let i = 1; ; i++) {
    try {
      return await birMarta<T>(amal, b, kutish)
    } catch (e) {
      if (!(e instanceof TgXato) || e.kod !== 429 || i >= URINISH || e.kut > 60) throw e
      toxtat = Math.max(toxtat, Date.now() + e.kut * 1000)
      // hammasi bir lahzada qaytmasligi uchun biroz yoyiladi
      await kutib(e.kut * 1000 + Math.random() * 1500)
    }
  }
}

async function birMarta<T>(amal: string, body: Record<string, unknown> | FormData | undefined, kutish: number): Promise<T> {
  if (!botYoqilgan()) throw new TgXato(0, 'Bot ulanmagan')
  const form = body instanceof FormData
  let r: Response
  try {
    r = await sorov(`${API()}/bot${TOKEN()}/${amal}`, () => ({
      method: 'POST',
      headers: form ? undefined : { 'Content-Type': 'application/json' },
      body: form ? body : JSON.stringify(body ?? {}),
      signal: AbortSignal.timeout(kutish),
      cache: 'no-store',
    }))
  } catch (e) {
    throw Object.assign(new TgXato(0, `${amal}: Telegram bilan aloqa yo‘q`), { cause: (e as { cause?: unknown })?.cause })
  }
  const j = (await r.json().catch(() => null)) as { ok?: boolean; result?: T; description?: string; parameters?: { retry_after?: number } } | null
  if (!j?.ok) throw new TgXato(r.status, `${amal}: ${j?.description ?? r.status}`, j?.parameters?.retry_after ?? 1)
  return j.result as T
}

/** Odam yuborgan faylni Telegram serveridan oqim sifatida oladi (token brauzerga chiqmaydi) */
export async function tgFayl(fileId: string): Promise<Response> {
  const f = await tg<{ file_path?: string }>('getFile', { file_id: fileId })
  if (!f.file_path || f.file_path.includes('..')) throw new TgXato(404, 'Fayl topilmadi')
  const r = await sorov(`${API()}/file/bot${TOKEN()}/${f.file_path}`, () => ({ signal: AbortSignal.timeout(60_000), cache: 'no-store' }))
  if (!r.ok) throw new TgXato(r.status, 'Fayl olinmadi')
  return r
}

let nom: Promise<string> | null = null
export const botNomi = () =>
  (nom ??= tg<{ username: string }>('getMe')
    .then((x) => x.username)
    .catch((e) => {
      nom = null
      throw e
    }))
