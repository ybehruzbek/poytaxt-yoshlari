import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { ismShakli } from '@/lib/ism'
import { logError } from '@/lib/log-error'
import { sanaOqi } from '@/lib/tabrik/tugilgan/sana-oqi'
import { SANASI_BOR } from '@/lib/tabrik/tugilgan/sana-sql'
import { kunOy } from '@/lib/tabrik/tugilgan/umumiy'
import type { TgChat } from '@/payload-types'

import { botYoqilgan, tg, vaqtincha } from './api'
import { db, drizzle, matnYubor, type Tugma, yoz } from './yozish'

/**
 * Yetakchi va koordinatorlarning tug‘ilgan sanasi: bot so‘raydi, odam oddiy yozib yuboradi va tugma bilan tasdiqlaydi.
 * Belgilar `tg_notices`da (tozalanmaydi):
 *   tugilgan-sana:yoqilgan — administrator so‘rashni yoqqan;
 *   tugilgan-sana:{chat} — so‘ralgan; `matn`: “soraldi”, “eslatildi” (3 kundan keyin yana bir marta) yoki “rad” (xohlamagan).
 * Tugmalar: b:h:<YYYYMMDD> — to‘g‘ri, b:q — qayta yozish, b:x — xohlamaydi.
 */
const YOQILGAN = 'tugilgan-sana:yoqilgan'
const kalit = (chat: number) => `tugilgan-sana:${chat}`
const BIR_DAQIQADA = 20
const ESLATMA_KUN = 3
const NAMUNA = 'Masalan: 15.03.2004'
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `b:${d}` })
const RAD = cb('Yozishni istamayman', 'x')

/** Amaldagi guvohnomasi bor, sanasi noma’lum yetakchi va koordinatorlar */
const SANASIZ = sql`FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND c."blocked" IS NOT TRUE
  LEFT JOIN "tg_notices" n ON n."key" = 'tugilgan-sana:' || c."id"
  WHERE o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND NOT ${SANASI_BOR}`
const sanasizi = async (chat: number) => (await (await drizzle()).execute(sql`SELECT o."id" ${SANASIZ} AND c."id" = ${chat} LIMIT 1`)).rows.length > 0
/** Amaldagi yetakchi yoki koordinatormi */
const rahbarmi = async (chat: number) => (await (await drizzle()).execute(sql`SELECT 1 FROM "officers" WHERE "tg_chat_id" = ${chat} AND "status" = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL LIMIT 1`)).rows.length > 0
const holati = async (chat: number) => (await (await drizzle()).execute(sql`SELECT "matn" FROM "tg_notices" WHERE "key" = ${kalit(chat)}`)).rows[0]?.matn as string | undefined

export type SorovHolati = { yoqilgan: boolean; sanasiz: number; soralmagan: number; kutilmoqda: number; rad: number; yozgan: number }
export async function sorovHolati(): Promise<SorovHolati> {
  const r = (await (await drizzle()).execute(sql`SELECT (SELECT count(*)::int FROM "tg_notices" WHERE "key" = ${YOQILGAN}) yoq, (SELECT count(DISTINCT "tg_chat_id")::int FROM "officers" WHERE "birth_date" IS NOT NULL) yozgan,
      count(*)::int sanasiz, count(*) FILTER (WHERE s.h IS NULL)::int soralmagan, count(*) FILTER (WHERE s.h IN ('soraldi', 'eslatildi'))::int kut, count(*) FILTER (WHERE s.h = 'rad')::int rad
    FROM (SELECT DISTINCT c."id", n."matn" h ${SANASIZ}) s`)).rows[0]
  return { yoqilgan: Number(r.yoq) > 0, sanasiz: Number(r.sanasiz), soralmagan: Number(r.soralmagan), kutilmoqda: Number(r.kut), rad: Number(r.rad), yozgan: Number(r.yozgan) }
}
export const sorovYoqish = async (kim: string) => void (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${YOQILGAN}, ${kim}, now(), now()) ON CONFLICT ("key") DO NOTHING`))
export const sorovOchirish = async () => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${YOQILGAN}`))

const SAVOL = (ism: string) =>
  `Hurmatli ${ism}!\n\nToshkent shahar hududiy Kengashi yetakchi va koordinatorlarni tug‘ilgan kunida tabriklaydi. Buning uchun tug‘ilgan sanangizni kun, oy va yil tartibida yozib yuboring.\n\n${NAMUNA}\n\nSana saytda ko‘rsatilmaydi.`
const ESLATMA = (ism: string) => `Hurmatli ${ism}!\n\nTug‘ilgan sanangizni hali yozmadingiz. Kengash Sizni tug‘ilgan kuningizda tabriklashi uchun uni shu suhbatda yozib yuboring.\n\n${NAMUNA}`

/** Navbatdagilardan so‘raydi, bir martada `BIR_DAQIQADA` tadan. Javob bermaganlarga 3 kundan keyin bir marta eslatadi */
export async function sanaSora(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21) return 0
  const d = await drizzle()
  if (!(await d.execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${YOQILGAN}`)).rows.length) return 0
  const l = (await d.execute(sql`SELECT * FROM (SELECT DISTINCT ON (c."id") c."id", o."first_name" ism, o."patronymic" ota, n."matn" h, n."updated_at" vaqt ${SANASIZ} ORDER BY c."id", o."id" DESC) x
    WHERE x.h IS NULL OR (x.h = 'soraldi' AND x.vaqt < now() - make_interval(days => ${ESLATMA_KUN})) ORDER BY x.h NULLS FIRST, x."id" LIMIT ${BIR_DAQIQADA}`)).rows as { id: number; ism: string; ota: string | null; h: string | null }[]
  let n = 0
  for (const x of l) {
    const yangi = x.h ? 'eslatildi' : 'soraldi'
    // belgi yuborishdan oldin qo‘yiladi: server o‘rtada to‘xtasa ham ikki marta so‘ralmaydi
    const band = x.h
      ? await d.execute(sql`UPDATE "tg_notices" SET "matn" = ${yangi}, "updated_at" = now() WHERE "key" = ${kalit(x.id)} AND "matn" = ${x.h} RETURNING "key"`)
      : await d.execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${kalit(x.id)}, ${yangi}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    try {
      const chat = await (await db()).findByID({ collection: 'tg-chats', id: x.id, depth: 0, overrideAccess: true })
      const ism = [x.ism, x.ota].map((s) => ismShakli((s ?? '').trim())).filter(Boolean).join(' ')
      await matnYubor(chat, x.h ? ESLATMA(ism) : SAVOL(ism), undefined, [RAD])
      n++
    } catch (e) {
      if (!vaqtincha(e)) continue // bloklagan bo‘lsa, matnYubor o‘zi belgilagan
      // aniq bormagan: keyingi daqiqada qayta uriniladi
      if (x.h) await d.execute(sql`UPDATE "tg_notices" SET "matn" = ${x.h}, "updated_at" = now() - make_interval(days => ${ESLATMA_KUN + 1}) WHERE "key" = ${kalit(x.id)}`)
      else await d.execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${kalit(x.id)}`)
      break
    }
  }
  return n
}

const YOL = { yil: `Yilini ham yozing. ${NAMUNA}`, notogri: `Bunday sana yo‘q. Kun, oy va yilni tekshirib, qaytadan yozing. ${NAMUNA}`, yosh: `Yilida xato borga o‘xshaydi. Tekshirib, qaytadan yozing. ${NAMUNA}` }
const toliq = (s: string) => `${s.slice(0, 4)}-yil ${kunOy(s)}`

/** So‘ralgan odam sana yozdimi. Saqlangan sanani ham shunday qayta yozib tuzatadi. Sanaga o‘xshamasa yoki undan so‘ralmagan bo‘lsa — false: xabar odatdagi yo‘ldan boradi */
export async function sanaMatni(chat: TgChat, matn: string, key: string): Promise<boolean> {
  const r = sanaOqi(matn, bugunSana())
  if (!r || !(await holati(chat.id)) || !(await rahbarmi(chat.id))) return false
  // sanasi bor odamning boshqa sanasi (masalan, tadbir kuni) Kengashga yozgan gapi bo‘lishi mumkin
  if ('xato' in r && !(await sanasizi(chat.id))) return false
  if (!(await yoz(chat.id, { dir: 'in', text: matn.slice(0, 200), key, botda: true }))) return true
  if ('xato' in r) await matnYubor(chat, YOL[r.xato])
  else await matnYubor(chat, `Tug‘ilgan sanangiz: ${toliq(r.sana)}. To‘g‘rimi?`, undefined, [cb('Ha, to‘g‘ri', `h:${r.sana.replaceAll('-', '')}`), cb('Qayta yozish', 'q')])
  return true
}

export async function sanaTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  const korsat = (text: string) => (msg ? tg('editMessageText', { chat_id: chat.chatId, message_id: msg, text }).catch((e) => logError('tugilgan-sana', e)) : matnYubor(chat, text))
  if (!(await holati(chat.id)) || !(await rahbarmi(chat.id))) return undefined
  const d = await drizzle()
  if (data === 'b:x') {
    if (!(await sanasizi(chat.id))) return void (await korsat('Tug‘ilgan sanangiz saqlangan.'))
    await d.execute(sql`UPDATE "tg_notices" SET "matn" = 'rad', "updated_at" = now() WHERE "key" = ${kalit(chat.id)}`)
    return void (await korsat('Tug‘ilgan sanangiz boshqa so‘ralmaydi. Fikringiz o‘zgarsa, sanani shu suhbatda yozib yuborishingiz mumkin.'))
  }
  if (data === 'b:q') return void (await korsat(`Tug‘ilgan sanangizni qaytadan yozing. ${NAMUNA}`))
  const m = /^b:h:(\d{4})(\d{2})(\d{2})$/.exec(data)
  const sana = m && `${m[1]}-${m[2]}-${m[3]}`
  const r = sana && sanaTogri(sana) ? sanaOqi(sana, bugunSana()) : null
  if (!r || 'xato' in r) return undefined
  // so‘ralgan odamning shu Telegram hisobidagi hamma lavozimlariga yoziladi; hisobdagi boshqa ismli rahbarga tegilmaydi
  const ism = ((await d.execute(sql`SELECT o."first_name" ism ${SANASIZ} AND c."id" = ${chat.id} ORDER BY o."id" DESC LIMIT 1`)).rows[0] ?? (await d.execute(sql`SELECT "first_name" ism FROM "officers" WHERE "tg_chat_id" = ${chat.id} AND "status" = 'qabul' ORDER BY "birth_date" IS NULL, "id" DESC LIMIT 1`)).rows[0])?.ism as string
  await d.execute(sql`UPDATE "officers" SET "birth_date" = ${r.sana}, "updated_at" = now() WHERE "tg_chat_id" = ${chat.id} AND "status" = 'qabul' AND lower(btrim("first_name")) = lower(btrim(${ism}))`)
  await korsat(`Rahmat! Tug‘ilgan sanangiz saqlandi: ${toliq(r.sana)}. Xato bo‘lsa, to‘g‘risini shu suhbatda qayta yozing.`)
  return 'Saqlandi'
}

/** Har daqiqada: yoqilgan bo‘lsa, sanasi yo‘qlardan so‘raladi. Keyin guvohnoma olganlardan ham o‘zi so‘raydi */
export function sanaTaymeri(): void {
  let band = false
  setInterval(() => {
    if (band) return
    band = true
    void sanaSora(new Date(Date.now() + 5 * 3600 * 1000).getUTCHours())
      .catch((e) => logError('tugilgan-sana', e))
      .finally(() => (band = false))
  }, 60_000)
}
