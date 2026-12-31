import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { getSocials } from '@/lib/socials-server'
import { botYoqilgan, sekin, tg, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { storiBelgisi, tarmoqTugmalari } from '@/lib/tgchat/stori'
import { db, drizzle } from '@/lib/tgchat/yozish'

import { type Bayram, BAYRAMLAR, type Guruh, type GuruhHolati, GURUHLAR, ochiqmi, TABRIK_FAYL } from './bayramlar'
import { murojaatIsmi, tabrikRasmi } from './rasm'

/**
 * Bayram tabriknomasini tarqatish. Belgilar `tg_notices`da turadi (alohida jadval kerak emas), har bir bayramniki alohida:
 *   tabrik:{bayram}:bosh:{guruh} — administrator shu guruhga yuborishni tasdiqlagan;
 *   tabrik:{bayram}:olgan:{chat} — shu odamga urinilgan: hech kimga, u ikki guruhda bo‘lsa ham, ikki marta bormaydi;
 *   tabrik:{bayram}:yetdi:{chat} — Telegram qabul qilgan.
 * Server o‘rtada qayta ishga tushsa, qolganidan davom etadi. Tasdiqdan bir kun o‘tgach yuborish o‘zi to‘xtaydi.
 */
const kalit = (b: Bayram, tur: 'bosh' | 'olgan' | 'yetdi', kim: string | number = '') => `tabrik:${b.v}:${tur}:${kim}`
const BIR_VAQTDA = 3

type Oluvchi = { id: number; chatId: string; guruh: Guruh; ism: string }

const amalda = (t: string) => sql.raw(`${t}."cert_no" IS NOT NULL AND ${t}."cert_revoked_at" IS NULL AND (${t}."cert_valid_until" IS NULL OR ${t}."cert_valid_until" >= '${bugunSana()}')`)
/** Har bir Telegram hisobi bitta guruhda: avval yetakchi, keyin koordinator, qolgani a’zo */
const ROYXAT = () => sql`SELECT DISTINCT ON (x.chat) x.chat, x.guruh, x.ism, x.ota, c."chat_id" FROM (
    SELECT o."tg_chat_id" chat, CASE WHEN o."post"::text = 'yetakchi' THEN 'yetakchilar' ELSE 'koordinatorlar' END guruh, o."first_name" ism, o."patronymic" ota, CASE WHEN o."post"::text = 'yetakchi' THEN 1 ELSE 2 END t, o."id"
      FROM "officers" o WHERE o."status" = 'qabul' AND ${amalda('o')}
    UNION ALL
    SELECT m."tg_chat_id", 'azolar', m."first_name", m."patronymic", 3, m."id" FROM "memberships" m WHERE ${amalda('m')}
  ) x JOIN "tg_chats" c ON c."id" = x.chat AND NOT COALESCE(c."blocked", false) ORDER BY x.chat, x.t, x."id" DESC`

async function navbatdagilar(b: Bayram, guruh: Guruh): Promise<Oluvchi[]> {
  const r = await (await drizzle()).execute(sql`SELECT r.* FROM (${ROYXAT()}) r WHERE r.guruh = ${guruh}
    AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = ${kalit(b, 'olgan')} || r.chat) ORDER BY r.chat`)
  return r.rows.map((x) => ({ id: Number(x.chat), chatId: String(x.chat_id), guruh, ism: murojaatIsmi(x.ism as string, x.ota as string) }))
}

const belgila = async (key: string) =>
  (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${key}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)).rows.length > 0
const ochir = async (key: string) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${key}`))
const ruxsatBor = async (b: Bayram, guruh: Guruh) =>
  ochiqmi(b, bugunSana()) &&
  (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${kalit(b, 'bosh', guruh)} AND "created_at" > now() - interval '1 day'`)).rows.length > 0

export async function tabrikHolati(b: Bayram): Promise<GuruhHolati[]> {
  const r = await (await drizzle()).execute(sql`SELECT r.guruh, count(*)::int jami,
      (count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = ${kalit(b, 'yetdi')} || r.chat)))::int yetdi,
      (count(*) FILTER (WHERE NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = ${kalit(b, 'olgan')} || r.chat)))::int qoldi
    FROM (${ROYXAT()}) r GROUP BY r.guruh`)
  return Promise.all(
    GURUHLAR.map(async ({ v }) => {
      const x = r.rows.find((y) => y.guruh === v)
      return { v, jami: Number(x?.jami ?? 0), yetdi: Number(x?.yetdi ?? 0), qoldi: Number(x?.qoldi ?? 0), ketmoqda: await ruxsatBor(b, v) }
    }),
  )
}

type Surat = { message_id?: number; photo?: { file_id?: string; width: number; height: number }[] }
async function yubor(b: Bayram, chatId: string, guruh: Guruh, ism: string, izoh = b.izoh): Promise<Surat> {
  const rasm = await tabrikRasmi(b, guruh, ism)
  const tugmalar = tarmoqTugmalari(await getSocials())
  const fd = new FormData()
  fd.set('chat_id', chatId)
  fd.set('caption', izoh)
  fd.set('caption_entities', JSON.stringify(storiBelgisi(izoh))) // sahifa nomi begona Telegram hisobiga havola bo‘lib qolmasin
  if (tugmalar.length) fd.set('reply_markup', JSON.stringify({ inline_keyboard: tugmalar.reduce<(typeof tugmalar)[]>((l, t, i) => (i % 2 ? [...l.slice(0, -1), [...l[l.length - 1], t]] : [...l, [t]]), []) }))
  fd.set('photo', new Blob([new Uint8Array(rasm)], { type: 'image/jpeg' }), `tabrik-${b.v}.jpg`)
  await sekin()
  return tg<Surat>('sendPhoto', fd, 60_000)
}

/** Sinov: uchala tabriknoma faqat shu Telegram hisobiga boradi va hech qanday belgi qo‘yilmaydi */
export async function tabrikSinovi(b: Bayram, chatId: string): Promise<{ eni: number; boyi: number }> {
  let s: Surat = {}
  for (const g of GURUHLAR) s = await yubor(b, chatId, g.v, 'Odil Yusupovich', `SINOV. ${g.t} uchun tabriknoma. Bu xabar faqat Sizga yuborildi.\n\n${b.izoh}`)
  const o = s.photo?.at(-1)
  return { eni: o?.width ?? 0, boyi: o?.height ?? 0 }
}

const g = globalThis as { __tabrik?: Set<string> }
const ishda = (g.__tabrik ??= new Set())

/**
 * Tabriknoma odamning suhbatida rasmi bilan ko‘rinadi. Suhbatning oxirgi vaqti ataylab o‘zgarmaydi (yoz() ishlatilmaydi):
 * minglab tabrik “Suhbatlar” ro‘yxatida odamlarning savollarini pastga surib yubormasin. Yozilmay qolsa, tabrik qayta yuborilmaydi.
 */
async function suhbatgaYoz(b: Bayram, o: Oluvchi, s: Surat): Promise<void> {
  try {
    const data = { chat: o.id, dir: 'out' as const, text: b.izoh, fileId: s.photo?.at(-1)?.file_id, fileName: `${TABRIK_FAYL}${b.t}.jpg`, fileKind: 'rasm' as const, key: `${o.chatId}:${s.message_id}` }
    await (await db()).create({ collection: 'tg-messages', data, overrideAccess: true })
  } catch (e) {
    logError('tabrik-suhbat', e)
  }
}

/** Bitta odamga. false — aloqa uzilgan, yuborish vaqtincha to‘xtaydi */
async function bittaga(b: Bayram, o: Oluvchi): Promise<boolean> {
  const olgan = kalit(b, 'olgan', o.id)
  if (!(await belgila(olgan))) return true
  try {
    const s = await yubor(b, o.chatId, o.guruh, o.ism)
    await belgila(kalit(b, 'yetdi', o.id))
    await suhbatgaYoz(b, o, s)
    return true
  } catch (e) {
    if (vaqtincha(e)) {
      await ochir(olgan) // aniq bormagan: keyingi daqiqalarda shu joydan davom etadi
      return false
    }
    // tabrik tufayli guvohnoma bekor qilinmasin: bu yerda faqat xabar bormasligi belgilanadi (blok.ts qoidasi ishlatilmaydi)
    if (e instanceof TgXato && e.kod === 403) await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE "id" = ${o.id}`)
    else logError('tabrik', e)
    return true
  }
}

export async function tabrikTarqat(b: Bayram, guruh: Guruh): Promise<void> {
  const ish = `${b.v}:${guruh}`
  if (!botYoqilgan() || ishda.has(ish)) return
  ishda.add(ish)
  try {
    const l = await navbatdagilar(b, guruh)
    let i = 0
    let davom = true
    const ishchi = async () => {
      while (davom && i < l.length) {
        const o = l[i++]
        // har bir odamdan oldin: administrator to‘xtatgan yoki muddati o‘tgan bo‘lsa, hech kimga bormaydi
        if (!(await ruxsatBor(b, guruh)) || !(await bittaga(b, o))) davom = false
      }
    }
    await Promise.all(Array.from({ length: BIR_VAQTDA }, ishchi))
  } catch (e) {
    logError('tabrik', e)
  } finally {
    ishda.delete(ish)
  }
}

export async function tabrikBoshla(b: Bayram, guruh: Guruh): Promise<void> {
  const bosh = kalit(b, 'bosh', guruh)
  if (!(await belgila(bosh))) await (await drizzle()).execute(sql`UPDATE "tg_notices" SET "created_at" = now(), "updated_at" = now() WHERE "key" = ${bosh}`)
}
export const tabrikToxtat = (b: Bayram, guruh: Guruh) => ochir(kalit(b, 'bosh', guruh))

/** Har daqiqada: tasdiqlangan guruhda qolganlar bo‘lsa, yuborish davom etadi */
export function tabrikTaymeri(): void {
  setInterval(() => {
    void (async () => {
      for (const b of BAYRAMLAR) for (const { v } of GURUHLAR) if (await ruxsatBor(b, v)) await tabrikTarqat(b, v)
    })().catch((e) => logError('tabrik', e))
  }, 60_000)
}
