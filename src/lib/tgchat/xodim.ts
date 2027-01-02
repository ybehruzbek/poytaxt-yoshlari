import 'server-only'

import { createHmac, randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { anketaTartibi } from '@/lib/anketa/baza'
import { APPEAL_TYPE } from '@/lib/boshqaruv/inbox-config'
import { bugunBoshi, oyNomi } from '@/lib/boshqaruv/vaqt'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { lavozim, tasdiqTosigi } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { muddatQatori } from '@/lib/guvohnoma/muddat-eslatma'
import { logError, xatolarniOl } from '@/lib/log-error'
import { davrStat, hozir, sozlangan } from '@/lib/statistika/cloudflare'
import { elonDavom } from '@/lib/yetakchi/elon'
import { ijroEslat } from '@/lib/yetakchi/ijro'
import { arizalarniOtkaz } from '@/lib/yetakchi/otkazish'
import type { TgGroup } from '@/payload-types'

import { botNomi, botYoqilgan, havolaBoshi, tg, TgXato } from './api'
import { boshqaVazifada, type GuruhChat } from './guruh'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { type Bolim, BOLIMLAR, type Hisob, hisobotMatni, isBolim, type Xabar, xabarlarniYig, xavfsiz, type Yuborish } from './xodim-matn'
import { db, drizzle } from './yozish'

/**
 * Xodimlarning yopiq guruhi — boshqaruv panelining Telegramdagi kichik ko‘rinishi. Guruhni administrator ochadi va paneldagi
 * bir martalik havola bilan ulaydi, bot bo‘limlarni (mavzularni) o‘zi ochadi. Xabarlar bazadan har daqiqada yig‘iladi: sayt
 * qayta ishga tushsa ham yo‘qolmaydi, `tg_notices` kaliti tufayli ikki marta bormaydi.
 * Guruhga telefon, pochta, hujjat va murojaat matni YUBORILMAYDI: ular login bilan ochiladigan panelda qoladi.
 */
const KALIT = 'xodim'
const KOD_MUDDATI = 60 * 60_000
const KUN = 86_400_000
const TZ = 5 * 3_600_000
const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')
const PANEL = '/boshqaruv/kiruvchi'

type Malumot = { mavzu?: Partial<Record<Bolim, number>>; ochirilgan?: Bolim[]; ulangan?: string; avvalgi?: { chat: string; mavzu: Partial<Record<Bolim, number>> } }
const malumot = (g: TgGroup) => (g.data && typeof g.data === 'object' && !Array.isArray(g.data) ? (g.data as Malumot) : {})
const xesh = (kod: string) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`tg-xodim:${kod}`).digest('hex')

const top = async (): Promise<TgGroup | null> =>
  (await (await db()).find({ collection: 'tg-groups', where: { key: { equals: KALIT } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
const yangila = async (id: number, data: { chatId?: string | null; title?: string | null; codeHash?: string | null; codeAt?: string | null; data?: Malumot }) => (await db()).update({ collection: 'tg-groups', id, data, overrideAccess: true })

export type XodimHolati = { nom: string; mavzular: number; jami: number; ochirilgan: Bolim[] } | null
export async function xodimHolati(): Promise<XodimHolati> {
  const g = await top()
  if (!g?.chatId) return null
  const m = malumot(g)
  return { nom: g.title ?? 'Guruh', mavzular: Object.keys(m.mavzu ?? {}).length, jami: BOLIMLAR.length, ochirilgan: (m.ochirilgan ?? []).filter(isBolim) }
}

/** Ulash uchun bir martalik kod: avvalgi guruh yangisi ulanguncha ishlayveradi */
export async function xodimKodi(): Promise<{ kod: string; url: string }> {
  const kod = randomBytes(18).toString('base64url')
  const data = { codeHash: xesh(kod), codeAt: new Date().toISOString() }
  const g = await top()
  if (g) await yangila(g.id, data)
  else await (await db()).create({ collection: 'tg-groups', data: { key: KALIT, ...data }, overrideAccess: true })
  return { kod, url: `${havolaBoshi()}/${await botNomi()}?startgroup=${kod}&admin=manage_topics+pin_messages` }
}

// `data` ichidagi bitta kalit bitta amal bilan o‘zgaradi: bo‘lim ochilayotganda o‘chirib qo‘yilgan xabar qayta yoqilib qolmaydi
export async function bolimYoq(k: Bolim, yoq: boolean): Promise<void> {
  await (await drizzle()).execute(sql`UPDATE "tg_groups" SET "data" = jsonb_set(COALESCE("data", '{}'::jsonb), '{ochirilgan}', (COALESCE("data"->'ochirilgan', '[]'::jsonb) - ${k}::text) || ${yoq ? JSON.stringify([k]) : '[]'}::jsonb) WHERE "key" = ${KALIT}`)
}
async function mavzuYoz(g: TgGroup, k: Bolim, raqam: number | null): Promise<void> {
  const eski = sql`COALESCE("data", '{}'::jsonb)`
  await (await drizzle()).execute(
    raqam === null
      ? sql`UPDATE "tg_groups" SET "data" = ${eski} #- ARRAY['mavzu', ${k}::text] WHERE "id" = ${g.id} AND "chat_id" = ${g.chatId}`
      : sql`UPDATE "tg_groups" SET "data" = jsonb_set(${eski}, '{mavzu}', COALESCE("data"->'mavzu', '{}'::jsonb) || jsonb_build_object(${k}::text, ${raqam}::int)) WHERE "id" = ${g.id} AND "chat_id" = ${g.chatId}`,
  )
}
export async function xodimUz(): Promise<void> {
  const g = await top()
  // ishlatilmagan ulash kodi ham bekor bo‘ladi
  if (!g) return
  // shu guruh qayta ulansa, bo‘limlar ikki marta ochilmasin
  const { mavzu, ochirilgan, avvalgi } = malumot(g)
  // uzilgan guruhdagi eski xabarlarga endi tegilmaydi, ularning nusxasi ham saqlanmaydi
  await (await drizzle()).execute(sql`UPDATE "tg_notices" SET "chat" = NULL, "msg" = NULL, "matn" = NULL WHERE "msg" IS NOT NULL`)
  await yangila(g.id, { chatId: null, title: null, data: { ochirilgan, avvalgi: g.chatId ? { chat: g.chatId, mavzu: mavzu ?? {} } : avvalgi }, codeHash: null, codeAt: null })
}

const jonat = (chat: string, matn: string, mavzu?: number, tugmalar: { text: string; url: string }[] = []) =>
  tg<{ message_id: number }>('sendMessage', {
    chat_id: chat,
    ...(mavzu ? { message_thread_id: mavzu } : {}),
    parse_mode: 'HTML',
    text: matn.slice(0, 4000),
    link_preview_options: { is_disabled: true },
    ...(tugmalar.length ? { reply_markup: { inline_keyboard: [tugmalar] } } : {}),
  })
const panel = (yol: string, text = 'Panelda ochish') => ({ text, url: `${SITE}${yol}` })

const SHART = 'Guruh sozlamalarida “Mavzular”ni yoqing va botni “Mavzularni boshqarish” huquqi bilan administrator qiling. Shundan so‘ng bo‘limlar bir necha daqiqada o‘zi ochiladi. Hozircha xabarlar umumiy suhbatga tushadi.'

/** Yetishmayotgan bo‘limlarni ochadi. Hammasi tayyor bo‘lsa — true */
/** Materiallar bo‘limi o‘chiq bo‘lsa, guruhda uning mavzusi ochilmaydi */
const kerakli = async () => ((await materialYoqilgan()) ? BOLIMLAR : BOLIMLAR.filter((b) => b.k !== 'material'))

async function mavzularniOch(g: TgGroup): Promise<boolean> {
  const mavzu = malumot(g).mavzu ?? {}
  for (const b of await kerakli()) {
    if (mavzu[b.k]) continue
    try {
      const r = await tg<{ message_thread_id: number }>('createForumTopic', { chat_id: g.chatId, name: b.t, icon_color: b.rang })
      // har biri darhol saqlanadi: yarmida to‘xtasa, qayta urinishda bo‘lim ikki marta ochilmaydi
      await mavzuYoz(g, b.k, r.message_thread_id)
    } catch {
      return false
    }
  }
  return true
}

/** Guruh keyinchalik ommaviy qilib qo‘yilsa, unga boshqa hech narsa bormaydi. Telegram javob bermasa ham yuborilmaydi */
async function yopiqmi(g: TgGroup): Promise<boolean> {
  const c = await tg<{ username?: string; active_usernames?: string[] }>('getChat', { chat_id: g.chatId })
  if (!c.username && !c.active_usernames?.length) return true
  await xodimUz()
  await jonat(String(g.chatId), 'Guruh ommaviy qilingani uchun saytdan uzildi. Arizalar haqidagi xabarlar faqat yopiq guruhga yuboriladi.').catch(() => null)
  return false
}

/** Hozir ulangan va hali ham yopiq guruh: eski xabarni yangilashdan oldin ham tekshiriladi */
export async function yopiqGuruh(): Promise<string | null> {
  const g = await top()
  return g?.chatId && (await yopiqmi(g)) ? String(g.chatId) : null
}

const kutib = new Map<string, number>()
async function tayyorla(g: TgGroup): Promise<TgGroup> {
  if ((await kerakli()).every((b) => malumot(g).mavzu?.[b.k]) || Date.now() - (kutib.get(String(g.chatId)) ?? 0) < 3 * 60_000) return g
  kutib.set(String(g.chatId), Date.now())
  const oldin = Object.keys(malumot(g).mavzu ?? {}).length
  const ok = await mavzularniOch(g)
  if (ok && !oldin) await jonat(String(g.chatId), 'Bo‘limlar tayyor. Yangi arizalar va hisobotlar o‘z bo‘limiga tushadi.\n\n/holat — hozirgi holat\n/hafta — oxirgi 7 kun', undefined, [panel('/boshqaruv', 'Boshqaruv paneli')])
  return (await top()) ?? g
}

/** Guruhga “/start KOD” yoki “/ulash KOD” yozildi. Kod shu guruhga tegishli bo‘lsa — true */
export async function xodimgaUla(chat: GuruhChat, kod: string): Promise<boolean> {
  // kod bitta amal bilan ishlatib qo‘yiladi: ikkinchi guruh shu kod bilan ulanmaydi
  const r = await (await drizzle()).execute(
    sql`UPDATE "tg_groups" SET "code_hash" = NULL WHERE "key" = ${KALIT} AND "code_hash" = ${xesh(kod)} AND "code_at" > ${new Date(Date.now() - KOD_MUDDATI).toISOString()}::timestamptz RETURNING "id"`,
  )
  if (!r.rows.length) return false
  if (chat.username) {
    await jonat(String(chat.id), 'Bu guruh ommaviy. Xodimlar uchun yopiq guruh oching va boshqaruv panelida ulashni qaytadan boshlang.')
    return true
  }
  if (await boshqaVazifada(chat.id, KALIT)) {
    await jonat(String(chat.id), 'Bu guruh saytga boshqa vazifa uchun ulangan. Xodimlar uchun alohida yopiq guruh oching va buyruqni o‘sha guruhga yozing.')
    return true
  }
  const id = Number(r.rows[0].id)
  const oldingi = (await top())!
  const eski = malumot(oldingi)
  const mavzu = oldingi.chatId === String(chat.id) ? eski.mavzu : eski.avvalgi?.chat === String(chat.id) ? eski.avvalgi.mavzu : {}
  const g = await yangila(id, { chatId: String(chat.id), title: (chat.title ?? 'Guruh').slice(0, 200), data: { mavzu, ochirilgan: eski.ochirilgan, ulangan: new Date().toISOString() } })
  kutib.delete(String(chat.id))
  await tg('setMyCommands', { scope: { type: 'chat', chat_id: chat.id }, commands: [{ command: 'holat', description: 'Hozirgi holat' }, { command: 'hafta', description: 'Oxirgi 7 kun' }] }).catch(() => null)
  await jonat(String(chat.id), 'Guruh saytga ulandi. Bo‘limlar ochilmoqda.')
  const y = await tayyorla(g)
  if (!(await kerakli()).every((b) => malumot(y).mavzu?.[b.k])) await jonat(String(chat.id), SHART)
  return true
}

/** Botning guruhdagi huquqi o‘zgardi */
export async function xodimHuquqi(chat: GuruhChat, a: { status: string; can_manage_topics?: boolean }): Promise<void> {
  const g = await top()
  if (!g || g.chatId !== String(chat.id)) return
  if (a.status === 'left' || a.status === 'kicked') return xodimUz()
  if (chat.username) return void (await yopiqmi(g))
  if (a.status === 'administrator' && a.can_manage_topics) {
    kutib.delete(String(chat.id))
    await tayyorla(g)
  }
}
/** “Mavzular” yoqilganda oddiy guruh superguruhga o‘tadi va raqami almashadi */
export async function xodimKochdi(eski: number, yangi: number): Promise<void> {
  const g = await top()
  if (g?.chatId === String(eski)) await tayyorla(await yangila(g.id, { chatId: String(yangi), data: { ...malumot(g), mavzu: {} } }))
}

/* ---------- hisob ---------- */

async function hisobla(dan: Date, gacha: Date): Promise<Hisob> {
  const d = await drizzle()
  const [a, b] = [dan.toISOString(), gacha.toISOString()]
  const r = await d.execute(sql`SELECT
    (SELECT count(*) FROM "appeals" WHERE "created_at" >= ${a}::timestamptz AND "created_at" < ${b}::timestamptz)::int AS y1,
    (SELECT count(*) FROM "memberships" WHERE "created_at" >= ${a}::timestamptz AND "created_at" < ${b}::timestamptz)::int AS y2,
    (SELECT count(*) FROM "officers" WHERE "created_at" >= ${a}::timestamptz AND "created_at" < ${b}::timestamptz)::int AS y3,
    (SELECT count(*) FROM "level_requests" WHERE "created_at" >= ${a}::timestamptz AND "created_at" < ${b}::timestamptz)::int AS y4,
    (SELECT count(*) FROM "volunteers" WHERE "created_at" >= ${a}::timestamptz AND "created_at" < ${b}::timestamptz)::int AS y5,
    (SELECT count(*) FROM "appeals" WHERE "status" IN ('yangi', 'jarayonda') AND ("ijro" IS NULL OR "ijro" = 'natija'))::int AS k1,
    (SELECT count(*) FROM "memberships" WHERE "status" = 'tekshir')::int AS k2,
    (SELECT count(*) FROM "officers" WHERE "status" = 'yangi' AND ("post" NOT IN ('fakultet', 'yonalish', 'fakyonalish') OR "leader_review" IS NOT NULL))::int AS k3,
    (SELECT count(*) FROM "level_requests" WHERE "status" = 'yangi')::int AS k4,
    (SELECT count(*) FROM "volunteers" WHERE "status" = 'yangi')::int AS k5,
    (SELECT count(*) FROM "tg_chats" WHERE "kut_at" IS NOT NULL AND "closed" IS NOT TRUE)::int AS k6,
    (SELECT count(*) FROM "text_errors" WHERE "status" = 'yangi')::int AS k7,
    (SELECT count(*) FROM "memberships" WHERE ${amaldagiAzo()})::int AS a1,
    (SELECT count(*) FROM "memberships" WHERE ${amaldagiAzo()} AND "gender" = 'erkak')::int AS a2,
    (SELECT count(*) FROM "memberships" WHERE ${amaldagiAzo()} AND "gender" = 'ayol')::int AS a3`)
  const x = r.rows[0] as Record<string, number>
  return {
    yangi: { murojaat: x.y1, azolik: x.y2, yetakchi: x.y3, bosqich: x.y4, volontyor: x.y5 },
    kutmoqda: { murojaat: x.k1, azolik: x.k2, yetakchi: x.k3, bosqich: x.k4, volontyor: x.k5, suhbat: x.k6, matn: x.k7 },
    azolar: { jami: x.a1, erkak: x.a2, ayol: x.a3 },
  }
}

const tk = (t: number) => new Date(t + TZ)
const sana = (t: number) => `${tk(t).getUTCDate()}-${oyNomi(tk(t).getUTCMonth())}`

/** Bugungi hisobot; tashrif soni kechaning shu vaqti bilan solishtiriladi. Statistika javob bermasa, hisobot usiz boradi */
async function bugungi(sarlavha: string): Promise<string> {
  const h = await hisobla(new Date(bugunBoshi()), new Date())
  const s = sozlangan() ? await hozir().catch(() => null) : null
  if (s) Object.assign(h, { tashrif: s.bugun, oldingi: s.keca })
  return hisobotMatni(sarlavha, h, 'Bugun kelgan', 'kechaning shu vaqtidan')
}
async function haftalik(dan: number, gacha: number, kunlar = 7): Promise<string> {
  const h = await hisobla(new Date(dan), new Date(gacha))
  const s = sozlangan() ? await davrStat(kunlar > 7 ? 90 : 30).catch(() => null) : null
  if (s) {
    const yig = (a: number, b: number) => s.seriya.filter((p) => p.t >= a && p.t < b).reduce((x, p) => ({ tashrif: x.tashrif + p.tashrif, koris: x.koris + p.koris }), { tashrif: 0, koris: 0 })
    h.tashrif = yig(dan, gacha)
    if (s.from <= dan - kunlar * KUN) h.oldingi = yig(dan - kunlar * KUN, dan)
  }
  return hisobotMatni(`${kunlar === 7 ? 'Haftalik hisobot' : `${kunlar} kunlik hisobot`}, ${sana(dan)} – ${sana(gacha - 1)}`, h, `${kunlar} kunda kelgan`, `avvalgi ${kunlar} kundan`)
}

/** Botdagi ish stoli uchun: bugungi holat (1), oxirgi 7 yoki 30 kun */
export function xodimHisoboti(kunlar: 1 | 7 | 30): Promise<string> {
  const ertaga = Date.parse(bugunBoshi()) + KUN
  return kunlar === 1 ? bugungi('Hozirgi holat') : haftalik(ertaga - kunlar * KUN, ertaga, kunlar)
}

let oxirgiBuyruq = 0
/** Guruhdagi buyruq: /holat yoki /hafta. Faqat ulangan guruhda ishlaydi, boshqa yozishmalar o‘qilmaydi */
export async function xodimBuyrugi(chat: GuruhChat, matn: string, mavzu?: number): Promise<void> {
  const b = /^\/(holat|hafta)(?:@\w+)?\s*$/.exec(matn)?.[1]
  if (!b || Date.now() - oxirgiBuyruq < 3000) return
  const g = await top()
  if (!g || g.chatId !== String(chat.id) || chat.username) return
  oxirgiBuyruq = Date.now()
  await jonat(g.chatId, await xodimHisoboti(b === 'hafta' ? 7 : 1), mavzu, [panel('/boshqaruv', 'Boshqaruv paneli')])
}

/* ---------- yangi yozuvlar ---------- */

const MUDDATI = () => sql`"status" = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "cert_valid_until" BETWEEN ${bugunSana()} AND ${uzaytirishKuni()}`
/** `guruh` — guruhga yuborilganlari bazaning o‘zida chiqarib tashlanadi: aks holda chegara (LIMIT) eskilari bilan to‘lib, yangilari ikki kun kechikardi */
async function yangiXabarlar(beri: string, guruh = false): Promise<Xabar[]> {
  const d = await drizzle()
  const q = async (s: ReturnType<typeof sql>) => (await d.execute(s)).rows as Record<string, string | number | null>[]
  const yoq = (kalit: string, jadval: string) => (guruh ? sql`AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = ${kalit} || ${sql.identifier(jadval)}."id")` : sql``)
  const [mud, tuz, ijr, mur, azo, rah, bos, vol, suh, mat, sor, mat2, tzl] = await Promise.all([
    // muddati 30 kun ichida tugaydigan guvohnomalar: faqat guruhga, har biri bir marta
    guruh
      ? q(sql`SELECT * FROM (SELECT 'muddat-guruh:y' || "id" || ':' || "cert_valid_until" AS kalit, "id", "name", "place", "post"::text AS post, "cert_valid_until" AS sana FROM "officers" WHERE ${MUDDATI()}
          UNION ALL SELECT 'muddat-guruh:v' || "id" || ':' || "cert_valid_until", "id", "name", "place", 'volontyor', "cert_valid_until" FROM "volunteers" WHERE ${MUDDATI()}) x
          WHERE NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = x.kalit) ORDER BY sana, "id" LIMIT 200`)
      : [],
    q(sql`SELECT "id", "target_name" AS name, "place" FROM "leader_requests" WHERE COALESCE("decided_at", "created_at") > ${beri}::timestamptz AND "status" = 'bajarildi' AND "kind" = 'koordinator' AND "data"::text ~ '"(lastName|firstName|patronymic|direction|faculty|appointedAt|photo)"' ORDER BY "id" LIMIT 100`),
    q(sql`SELECT s."id", s."kind"::text AS kind, s."appeal_id" AS murojaat, a."ijro_place" AS place FROM "appeal_steps" s JOIN "appeals" a ON a."id" = s."appeal_id" WHERE s."side" = 'yetakchi' AND s."kind" IN ('natija', 'izoh', 'qaytardi') AND s."created_at" > ${beri}::timestamptz ORDER BY s."id" LIMIT 200`),
    q(sql`SELECT "id", "type"::text AS type, "name" FROM "appeals" WHERE "created_at" > ${beri}::timestamptz ${yoq('murojaat:', 'appeals')} ORDER BY "id" LIMIT 200`),
    q(sql`SELECT "id", "name", "place", "status"::text AS status, "cert_no" AS raqam FROM "memberships" WHERE "created_at" > ${beri}::timestamptz ${yoq('azo:', 'memberships')} ORDER BY ("status" IN ('tekshir', 'takror')) DESC, "id" LIMIT 500`),
    q(sql`SELECT "id", "name", "place", "unit", "post"::text AS post, "status"::text AS status, "leader_review"::text AS javob, "created_at" > ${beri}::timestamptz AS yangi FROM "officers" WHERE "created_at" > ${beri}::timestamptz OR ("updated_at" > ${beri}::timestamptz AND "leader_review" IS NOT NULL AND "status" = 'yangi') ORDER BY "id" LIMIT 200`),
    q(sql`SELECT "id", "name", "place", "level"::text AS level, "status"::text AS status, "leader_review"::text AS javob, "created_at" > ${beri}::timestamptz AS yangi FROM "level_requests" WHERE "created_at" > ${beri}::timestamptz OR ("updated_at" > ${beri}::timestamptz AND "leader_review" IS NOT NULL AND "status" = 'yangi') ORDER BY "id" LIMIT 200`),
    q(sql`SELECT "id", "name", "place" FROM "volunteers" WHERE "created_at" > ${beri}::timestamptz ${yoq('volontyor:', 'volunteers')} ORDER BY "id" LIMIT 200`),
    q(sql`SELECT "id", "name", "username", "unread", floor(extract(epoch from "last_at") / 3600)::bigint AS soat FROM "tg_chats" WHERE "unread" > 0 AND "last_at" > ${beri}::timestamptz ORDER BY "last_at" DESC LIMIT 300`),
    q(sql`SELECT "id", "page" FROM "text_errors" WHERE "created_at" > ${beri}::timestamptz ORDER BY "id" LIMIT 100`),
    q(sql`SELECT "id", "target_name" AS name, "place" FROM "leader_requests" WHERE "updated_at" > ${beri}::timestamptz AND "status" = 'kutmoqda' ORDER BY "id" LIMIT 100`),
    q(sql`SELECT "id", "title", "place", "due_at" < now() AS kech, floor(extract(epoch from "sent_at"))::bigint AS vaqt FROM "org_materials" WHERE "status" IN ('navbatda', 'korilmoqda') AND ("sent_at" > ${beri}::timestamptz OR ("due_at" < now() AND "due_at" > ${beri}::timestamptz)) ORDER BY "id" LIMIT 100`),
    // Kengash qarorini kutayotgan tuzilma arizalari: yetakchi tasdiqlagani yoki qamrovi bitta tashkilotdan kengi
    q(sql`SELECT "id", "name", "place", "leader_name" AS yetakchi, "leader_at" IS NOT NULL AS tasdiq, floor(extract(epoch from COALESCE("leader_at", "created_at")))::bigint AS vaqt FROM "student_orgs" WHERE "status" = 'kengashda' AND "updated_at" > ${beri}::timestamptz ORDER BY "id" LIMIT 100`),
  ])
  const s = (v: unknown) => String(v ?? '')
  const yol = (p: string, id: unknown) => `${PANEL}/${p}?holat=all&id=${Number(id)}`
  const javob = (v: unknown) => (v === 'ha' ? 'OTT yetakchisi tasdiqladi' : 'OTT yetakchisi rad etdi')
  return [
    ...mur.map((x): Xabar => ({ bolim: 'murojaat', qaror: 'mur', kalit: `murojaat:${x.id}`, sarlavha: 'Yangi murojaat', qatorlar: [s(x.name), `Turi: ${APPEAL_TYPE[s(x.type)]?.t ?? s(x.type)}`, `Raqami: ${x.id}`], yol: yol('murojaatlar', x.id) })),
    ...mud.map((x): Xabar => ({ bolim: x.post === 'volontyor' ? 'volontyor' : 'yetakchi', kalit: s(x.kalit), sarlavha: 'Guvohnoma muddati tugayapti', qatorlar: [s(x.name), `${muddatQatori(s(x.post))}: ${nuqtali(s(x.sana))} gacha`, s(x.place)], yol: `${PANEL}/${x.post === 'volontyor' ? 'volontyorlik' : 'yetakchilar'}?holat=muddat&id=${Number(x.id)}` })),
    ...tuz.map((x): Xabar => ({ bolim: 'yetakchi', kalit: `ytuzat:${x.id}`, sarlavha: 'Yetakchi koordinator guvohnomasini yangiladi', qatorlar: [s(x.name), s(x.place)], yol: '/boshqaruv/yetakchi-kabinetlari?bolim=jurnal' })),
    ...ijr.map((x): Xabar => ({ bolim: 'murojaat', ...(x.kind === 'izoh' ? {} : { qaror: 'mur' }), kalit: `ijro:${x.id}`, sarlavha: x.kind === 'natija' ? 'Yetakchi natija yubordi: qaror kerak' : x.kind === 'qaytardi' ? 'Yetakchi murojaatni Kengashga qaytardi' : 'Yetakchi izoh yozdi', qatorlar: [`Murojaat raqami: ${x.murojaat}`, s(x.place)], yol: yol('murojaatlar', x.murojaat) })),
    ...azo.map((x): Xabar => {
      const tek = x.status === 'tekshir' || x.status === 'takror'
      return { bolim: 'azolik', ...(x.status === 'tekshir' ? { qaror: 'tah' } : {}), kalit: `azo:${x.id}`, sarlavha: tek ? 'A’zolik arizasi: tekshirish kerak' : 'Yangi a’zo', qatorlar: [s(x.name), s(x.place), x.raqam ? `Guvohnoma: ${x.raqam}` : ''], yol: yol('azolik', x.id) }
    }),
    ...rah.flatMap((x): Xabar[] => [
      ...(x.yangi && x.status !== 'rad' ? [{ bolim: 'yetakchi' as const, ...(x.status === 'yangi' && !tasdiqTosigi({ post: String(x.post) }) ? { qaror: 'yet' as const } : {}), kalit: `rahbar:${x.id}`, sarlavha: 'Yangi guvohnoma arizasi', qatorlar: [s(x.name), [lavozim(x.post).t, x.unit].filter(Boolean).join(': '), s(x.place), x.status === 'tavsiya' ? 'Avval OTT yetakchisi ko‘rib chiqadi' : tasdiqTosigi({ post: String(x.post) }) && !x.javob ? 'OTTda guvohnomali yetakchi yo‘q' : 'Kengash qarori kutilmoqda'], yol: yol('yetakchilar', x.id) }] : []),
      ...(x.javob && x.status === 'yangi' ? [{ bolim: 'yetakchi' as const, qaror: 'yet' as const, kalit: `rahbar:${x.id}:javob`, sarlavha: 'Kengash qarori kutilmoqda', qatorlar: [s(x.name), [lavozim(x.post).t, x.unit].filter(Boolean).join(': '), s(x.place), javob(x.javob)], yol: yol('yetakchilar', x.id) }] : []),
    ]),
    ...bos.flatMap((x): Xabar[] => [
      ...(x.yangi ? [{ bolim: 'bosqich' as const, ...(x.status === 'yangi' && !x.javob ? { qaror: 'bos' as const } : {}), kalit: `bosqich:${x.id}`, sarlavha: 'Bosqichini oshirishga ariza', qatorlar: [s(x.name), `So‘ralgan bosqich: ${darajaNomi(x.level)}`, s(x.place)], yol: yol('bosqichlar', x.id) }] : []),
      ...(x.javob && x.status === 'yangi' ? [{ bolim: 'bosqich' as const, qaror: 'bos' as const, kalit: `bosqich:${x.id}:javob`, sarlavha: 'Kengash qarori kutilmoqda', qatorlar: [s(x.name), `So‘ralgan bosqich: ${darajaNomi(x.level)}`, javob(x.javob)], yol: yol('bosqichlar', x.id) }] : []),
    ]),
    ...mat2.flatMap((x): Xabar[] => [
      { bolim: 'material', kalit: `material:${x.id}:${x.vaqt}`, sarlavha: 'Yangi material tekshiruvni kutmoqda', qatorlar: [s(x.title), s(x.place)], yol: `/boshqaruv/materiallar/${Number(x.id)}` },
      ...(x.kech ? [{ bolim: 'material' as const, kalit: `material:${x.id}:${x.vaqt}:kech`, sarlavha: 'Material muddati o‘tdi', qatorlar: [s(x.title), s(x.place)], yol: `/boshqaruv/materiallar/${Number(x.id)}` }] : []),
    ]),
    ...tzl.map((x): Xabar => ({ bolim: 'yetakchi', kalit: `tuzilma:${x.id}:${x.vaqt}`, sarlavha: 'Talabalar tuzilmasi guvohnoma kutmoqda', qatorlar: [s(x.name), s(x.place), x.tasdiq ? `Yetakchi tasdiqlagan: ${s(x.yetakchi)}` : 'Qamrovi keng, Kengash o‘zi tekshiradi'], yol: `/boshqaruv/tuzilmalar/${Number(x.id)}` })),
    ...sor.map((x): Xabar => ({ bolim: 'yetakchi', qaror: 'tah', kalit: `ysorov:${x.id}`, sarlavha: 'Yetakchining so‘rovi: Kengash tasdig‘i kerak', qatorlar: [s(x.name), s(x.place)], yol: '/boshqaruv/yetakchi-kabinetlari' })),
    ...vol.map((x): Xabar => ({ bolim: 'volontyor', qaror: 'vol', kalit: `volontyor:${x.id}`, sarlavha: 'Volontyorlikka ariza', qatorlar: [s(x.name), s(x.place)], yol: yol('volontyorlik', x.id) })),
    // bitta suhbat haqida soatiga ko‘pi bilan bir marta
    ...suh.map((x): Xabar => ({ bolim: 'suhbat', qaror: 'suh', kalit: `suhbat:${x.id}:${x.soat}`, sarlavha: 'Botga xabar keldi', qatorlar: [s(x.name || x.username || 'Telegram foydalanuvchisi'), `O‘qilmagan: ${x.unread}`], yol: `/boshqaruv/suhbatlar?id=${Number(x.id)}` })),
    ...mat.map((x): Xabar => ({ bolim: 'tizim', kalit: `matn:${x.id}`, sarlavha: 'Saytdagi matnda xato topildi', qatorlar: [`Sahifa: ${s(x.page)}`], yol: yol('matn-xatolari', x.id) })),
  ]
}

/** Kalitlarni band qiladi: faqat hali yuborilmaganlari qaytadi (bir vaqtda ikkita server ishlasa ham) */
async function bandQil(l: string[]): Promise<Set<string>> {
  if (!l.length) return new Set()
  const r = await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") SELECT k, now(), now() FROM json_array_elements_text(${JSON.stringify(l)}::json) k ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
  return new Set(r.rows.map((x) => String(x.key)))
}
const boshat = async (l: string[]) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" IN (SELECT json_array_elements_text(${JSON.stringify(l)}::json))`))

async function yubor(g: TgGroup, y: Yuborish): Promise<void> {
  try {
    const m = await jonat(String(g.chatId), y.matn, malumot(g).mavzu?.[y.bolim], [panel(y.yol, y.tugma)])
    // bitta arizaga bitta xabar bo‘lsa, raqami eslab qolinadi: qaror chiqqach, shu xabarning o‘zi yangilanadi
    if (y.kalitlar.length === 1) await (await drizzle()).execute(sql`UPDATE "tg_notices" SET "chat" = ${String(g.chatId)}, "msg" = ${m.message_id}, "matn" = ${y.matn} WHERE "key" = ${y.kalitlar[0]}`).catch((e) => logError('telegram-xodim', e))
  } catch (e) {
    // Telegram qabul qilmaydigan bitta xabar qolganlarini to‘xtatib qo‘ymaydi: u o‘tkazib yuboriladi
    if (e instanceof TgXato && e.kod === 400 && !/thread not found|chat not found/i.test(e.message)) return logError('telegram-xodim', e)
    if (y.kalitlar.length) await boshat(y.kalitlar)
    // bo‘lim o‘chirib yuborilgan bo‘lsa, keyingi daqiqada yangisi ochiladi
    if (e instanceof TgXato && /thread not found/i.test(e.message)) {
      kutib.delete(String(g.chatId))
      await mavzuYoz(g, y.bolim, null)
    }
    throw e
  }
}

let yigindi = 0
/** Har daqiqada: yangi yozuvlar, vaqti kelgan hisobot va tizim xabarlari */
export async function xodimTekshir(): Promise<void> {
  const g0 = await top()
  if (!g0?.chatId) return
  const g = await tayyorla(g0)
  const m = malumot(g)
  const och = new Set<Bolim>(m.ochirilgan ?? [])
  const now = Date.now()
  const beri = new Date(Math.max(now - 2 * KUN, Date.parse(m.ulangan ?? '') || now)).toISOString()
  const xabarlar = (await yangiXabarlar(beri, true)).filter((x) => !och.has(x.bolim))
  const yangi = await bandQil(xabarlar.map((x) => x.kalit))
  const navbat = xabarlarniYig(xabarlar.filter((x) => yangi.has(x.kalit)))

  const soat = tk(now).getUTCHours()
  const kun = new Date(now + TZ).toISOString().slice(0, 10)
  if (!och.has('hisobot')) {
    if (soat >= 20 && (await bandQil([`kun:${kun}`])).size) navbat.push({ bolim: 'hisobot', kalitlar: [`kun:${kun}`], matn: await bugungi(`Kunlik hisobot, ${sana(now)}`), yol: '/boshqaruv/statistika', tugma: 'Statistika' })
    if (tk(now).getUTCDay() === 1 && soat >= 9 && (await bandQil([`hafta:${kun}`])).size) {
      const bosh = Date.parse(bugunBoshi())
      navbat.push({ bolim: 'hisobot', kalitlar: [`hafta:${kun}`], matn: await haftalik(bosh - 7 * KUN, bosh), yol: '/boshqaruv/statistika', tugma: 'Statistika' })
    }
  }
  if (!och.has('tizim')) {
    const v = process.env.NODE_ENV === 'production' ? await readFile('.next/BUILD_ID', 'utf8').then((x) => x.trim(), () => '') : ''
    if (v && (await bandQil([`versiya:${v}`])).size) navbat.push({ bolim: 'tizim', kalitlar: [`versiya:${v}`], matn: '<b>Sayt yangilandi</b>\nSaytning yangi versiyasi ishga tushirildi.', yol: '/boshqaruv', tugma: 'Boshqaruv paneli' })
    if (now - yigindi > 30 * 60_000) {
      yigindi = now
      const x = xatolarniOl()
      if (x.length) navbat.push({ bolim: 'tizim', kalitlar: [], matn: [`<b>Saytda xatolar: ${x.reduce((a, [, n]) => a + n, 0)} ta</b>`, ...x.slice(0, 10).map(([k, n]) => `${xavfsiz(k)}: ${n}`)].join('\n'), yol: '/boshqaruv', tugma: 'Boshqaruv paneli' })
    }
  }
  if (!navbat.length) return
  if (!(await yopiqmi(g).catch(async (e) => (await boshat(navbat.flatMap((x) => x.kalitlar)), Promise.reject(e))))) return
  // bitta xabar bormasa (Telegram cheklovi), qolganlari ham bo‘shatiladi va keyingi daqiqada qayta uriniladi
  for (let i = 0; i < navbat.length; i++) {
    try {
      await yubor(g, navbat[i])
    } catch (e) {
      const qoldi = navbat.slice(i + 1).flatMap((x) => x.kalitlar)
      if (qoldi.length) await boshat(qoldi)
      throw e
    }
  }
}

export async function xodimSinov(): Promise<void> {
  const g = await top()
  if (!g?.chatId || !(await yopiqmi(g))) throw new Error('Guruh ulanmagan')
  const y = await tayyorla(g)
  await jonat(String(y.chatId), await bugungi('Sinov xabari: hozirgi holat'), malumot(y).mavzu?.hisobot, [panel('/boshqaruv', 'Boshqaruv paneli')])
}

export function xodimTaymeri(): void {
  const g = globalThis as { __xodimTaymer?: boolean }
  if (!botYoqilgan() || g.__xodimTaymer) return
  g.__xodimTaymer = true
  let band = false
  const tick = async () => {
    if (band) return
    band = true
    try {
      await xodimTekshir()
    } catch (e) {
      logError('telegram-xodim', e)
    }
    try {
      const { shaxsiyXabar } = await import('./stol-eslatma')
      await shaxsiyXabar(yangiXabarlar, bandQil, boshat, tk(Date.now()))
    } catch (e) {
      logError('telegram-shaxsiy', e)
    }
    try {
      await arizalarniOtkaz()
    } catch (e) {
      logError('ariza-otkazish', e)
    }
    try {
      const { kutayotganlargaXabar } = await import('./faoliyat')
      await kutayotganlargaXabar(tk(Date.now()).getUTCHours())
    } catch (e) {
      logError('telegram-kutayotganlar', e)
    }
    try {
      const { yoriqnomaTarqat } = await import('./orin')
      const soat = tk(Date.now()).getUTCHours()
      await yoriqnomaTarqat(soat)
    } catch (e) {
      logError('telegram-orin', e)
    }
    try {
      const { muddatEslat } = await import('@/lib/guvohnoma/muddat-eslatma')
      await muddatEslat(tk(Date.now()).getUTCHours())
    } catch (e) {
      logError('muddat-eslatma', e)
    }
    try {
      const { arizaEslat } = await import('./ariza-eslatma')
      await arizaEslat()
    } catch (e) {
      logError('ariza-eslatma', e)
    }
    try {
      await elonDavom()
    } catch (e) {
      logError('yetakchi-elon', e)
    }
    try {
      await ijroEslat(tk(Date.now()).getUTCHours())
      await anketaTartibi(tk(Date.now()).getUTCHours())
    } catch (e) {
      logError('ijro-eslatma', e)
    } finally {
      band = false
    }
  }
  setTimeout(tick, 20_000)
  setInterval(tick, 60_000)
  // eski kalitlar kerak emas: xabarlar faqat oxirgi 2 kundan yig‘iladi
  const tozala = () => void drizzle().then((d) => d.execute(sql`DELETE FROM "tg_notices" WHERE "created_at" < now() - interval '30 days' AND "key" NOT LIKE 'tabrik:%' AND "key" NOT LIKE 'tugilgan%' AND "key" NOT LIKE 'muddat%'`)).catch((e) => logError('telegram-xodim', e))
  setTimeout(tozala, 10 * 60_000) // sayt har kuni yangilansa ham ishlaydi
  setInterval(tozala, KUN)
}
