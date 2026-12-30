import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { db, drizzle } from '@/lib/tgchat/yozish'
import { azoByChat, type Odam, odamByChat, yetakchiChati } from '@/lib/yetakchi/azolar'
import { ottYozuvi } from '@/lib/yetakchi/malumot'
import { mavzuNomi, xabarlar } from '@/lib/yetakchi/suhbat'
import type { LeaderThread, Officer, TgChat } from '@/payload-types'

/**
 * A’zoning yozishmalari: kabinetda (saytda va Telegram ichida) ham, bot suhbatida ham bitta manba. Qayerdan yozilsa ham, xabar
 * o‘sha yozishmaga tushadi va javobi ikkala joyda ko‘rinadi.
 */
export type Juft = { a: Odam; y: Officer } | { sabab: string }

/** A’zo (yoki koordinator) va uning yetakchisi. Botdagi /yetakchim bilan bir xil qoida; yozib bo‘lmasa — sababi */
export async function yetakchiJufti(chat: number, faqatAzo = false): Promise<Juft> {
  const o = await odamByChat(chat)
  if (!o || (faqatAzo && !o.id)) return { sabab: 'Yoshlar yetakchisi oliy ta’lim tashkilotlarida saylanadi. Savolingizni Kengashga yozing, xodimlar javob beradi.' }
  const y = await amaldagiYetakchi(o.place)
  const yc = y && yetakchiChati(y)
  if (!yc) return { sabab: `${o.place} yoshlar yetakchisi hali tasdiqlanmagan. Savolingizni Kengashga yozing, xodimlar javob beradi.` }
  if (yc === chat) return { sabab: 'Siz shu tashkilotning yoshlar yetakchisisiz. A’zolaringizning xabarlari yetakchi kabinetida turadi.' }
  return { a: o, y }
}

export type YetakchiKarta = { ism: string; joy: string; surat: string }
export async function yetakchiKartasi(y: Officer): Promise<YetakchiKarta> {
  const img = (await ottYozuvi(y.place).catch(() => null))?.leader?.img
  const o = img && typeof img === 'object' ? img : null
  return { ism: [y.lastName, y.firstName].join(' '), joy: y.place, surat: (o?.sizes as Record<string, { url?: string | null }> | undefined)?.thumb?.url ?? o?.url ?? '' }
}

export type Xabar = { id: string; men: boolean; tizim?: boolean; text: string; vaqt: string; fayl: string; rasm: boolean; ovoz: boolean; manzil: string }

/** Yetakchi bilan yozishma (murojaatlar alohida). Faqat shu odamning o‘z suhbati qaytadi */
export async function yetakchiSuhbati(chat: number, id?: number): Promise<LeaderThread | null> {
  const r = await (await db()).find({ collection: 'leader-threads', where: { and: [{ chat: { equals: chat } }, id ? { id: { equals: id } } : { kind: { equals: 'xabar' } }] }, sort: '-lastAt', limit: 1, depth: 1, pagination: false, overrideAccess: true })
  return r.docs[0] ?? null
}
/** Tizim yozuvidan a’zoga faqat unga aytilgan qismi ko‘rinadi: yetakchining Kengashga yozgan izohi va tahrir tarixi ichki ma’lumot */
export const azogaTizim = (s: string) => (s.startsWith('Kengashga uzatildi.') ? 'Kengashga uzatildi.' : /^Murojaat (yopildi\. Natija: |qayta ochildi\.$)/.test(s) ? s : '')
export async function yetakchiXabarlari(t: LeaderThread): Promise<Xabar[]> {
  return (await xabarlar(t.id)).map((x) => (x.dir === 'tizim' ? { ...x, text: azogaTizim(x.text ?? ''), fileId: null } : x)).filter((x) => x.dir !== 'tizim' || x.text).map((x) => ({ id: String(x.id), men: x.dir === 'azo', tizim: x.dir === 'tizim', text: x.text ?? '', vaqt: x.createdAt, fayl: x.fileId ? (x.fileName ?? 'Fayl') : '', rasm: x.fileKind === 'rasm', ovoz: x.fileKind === 'ovoz', manzil: `/api/kabinet/suhbat/yetakchi/${x.id}` }))
}

/** Kengash bilan suhbat: odam yozgani va xodim javobi. Botning avtomatik xabarlari ko‘rsatilmaydi */
export async function kengashXabarlari(chat: number): Promise<Xabar[]> {
  const r = await (await drizzle()).execute(sql`SELECT "id", "dir"::text AS dir, "text", "file_id", "file_name", "file_kind"::text AS tur, "created_at" FROM "tg_messages" WHERE "chat_id" = ${chat}
    AND (("dir" = 'in' AND COALESCE("text", '') !~ '^/') OR ("dir" = 'out' AND "by" IS NOT NULL AND "by" NOT LIKE 'raqam:%')) ORDER BY "id" DESC LIMIT 100`)
  return (r.rows as { id: number; dir: string; text: string | null; file_id: string | null; file_name: string | null; tur: string | null; created_at: string | Date }[]).reverse().map((x) => ({
    id: String(x.id), men: x.dir === 'in', text: x.text ?? '', vaqt: new Date(x.created_at).toISOString(), fayl: x.file_id ? (x.file_name ?? 'Fayl') : '', rasm: x.tur === 'rasm', ovoz: x.tur === 'ovoz', manzil: `/api/kabinet/suhbat/kengash/${x.id}`,
  }))
}

/** “Xabarlar” bo‘limining bosh sahifasi */
export async function suhbatRoyxati(chat: TgChat) {
  const [juft, keng, mur, azo] = await Promise.all([
    yetakchiJufti(chat.id),
    kengashXabarlari(chat.id),
    (await db()).find({ collection: 'leader-threads', where: { and: [{ chat: { equals: chat.id } }, { kind: { equals: 'murojaat' } }] }, sort: '-lastAt', limit: 30, depth: 0, pagination: false, overrideAccess: true }),
    azoByChat(chat.id),
  ])
  const t = 'y' in juft ? await yetakchiSuhbati(chat.id) : null
  const oz = keng.at(-1)
  return {
    yetakchi: 'y' in juft ? await yetakchiKartasi(juft.y) : null,
    sabab: 'sabab' in juft ? juft.sabab : '',
    yetakchiOxirgi: t?.lastText ?? '',
    kengashOxirgi: oz ? oz.text || oz.fayl : '',
    murojaatlar: mur.docs.map((x) => ({ id: x.id, t: mavzuNomi(x.topic), oxirgi: x.lastText ?? '', holat: x.status === 'yopildi' ? 'Yopildi' : x.status === 'kengashda' ? 'Kengashda' : 'Ko‘rib chiqilmoqda', yopiq: x.status === 'yopildi' })),
    /** yetakchining e’lonlari faqat a’zoga boradi */
    elon: 'y' in juft && azo ? !chat.ytElonYoq : null,
  }
}
