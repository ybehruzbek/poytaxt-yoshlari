import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { TUMANLAR } from '@/config/tumanlar'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { tugYoz } from '@/lib/guvohnoma/rahbar-azolik'
import { ismShakli } from '@/lib/ism'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { sanaOqi } from '@/lib/tabrik/tugilgan/sana-oqi'
import { davlatTogri, TUG_HUDUDLAR, type TugJoy, tugJoyMatni, tugJoyOqi, TUMANSIZ, XORIJ } from '@/lib/tug-joy'
import type { TgChat } from '@/payload-types'

import { botYoqilgan, vaqtincha } from './api'
import { FAOL, HUDUDLAR, korsat, kunlar, oylar, type Tanlov, tasdiq, toliq, yillar, YOL } from './tugilgan-sana'
import { db, drizzle, matnYubor, type Tugma, yoz } from './yozish'

/**
 * Hamma a’zo va volontyorning tug‘ilgan joyi (yo‘q bo‘lsa, sanasi ham). Yetakchi va koordinatorlardan `tugilgan-sana.ts` so‘raydi, ular bu yerga kirmaydi.
 * Tanlov tugmalari o‘sha faylniki, faqat belgisi “j:”. Belgilar `tg_notices`da (tozalanmaydi):
 *   tug-joy:yoqilgan — administrator so‘rashni yoqqan;
 *   tug-joy:{chat} — “soraldi”, “eslatildi” yoki “tugadi”; tug-joy:{chat}:davlat — davlat nomi kutilmoqda.
 */
const YOQILGAN = 'tug-joy:yoqilgan'
const kalit = (chat: number) => `tug-joy:${chat}`
const BIR_DAQIQADA = 30
const ESLATMA_KUN = 3
const j = (l: Tugma[]): Tugma[] => l.map((t) => ('callback_data' in t && t.callback_data ? { ...t, callback_data: `j${t.callback_data.slice(1)}` } : t))

// bitta Telegram hisobida oila a’zolari ham bo‘lishi mumkin: har biridan alohida so‘raladi
const SANA = sql.raw(`~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)
const bor = (ustun: 'birth_region' | 'birth_date') => sql`(${sql.join((['memberships', 'volunteers', 'officers'] as const).map((t) => sql`EXISTS (SELECT 1 FROM ${sql.identifier(t)} k WHERE k."tg_chat_id" = x.chat AND lower(btrim(k."first_name")) = lower(btrim(x.ism)) AND ${ustun === 'birth_date' ? sql`k."birth_date" ${SANA}` : sql`k."birth_region" IS NOT NULL`})`), sql` OR `)})`
const KERAK = () => sql`FROM (
    SELECT m."tg_chat_id" chat, m."id", m."first_name" ism, m."last_name" fam, m."patronymic" ota, 0 tur FROM "memberships" m WHERE ${amaldagiAzo('m')}
    UNION ALL
    SELECT v."tg_chat_id", v."id", v."first_name", v."last_name", v."patronymic", 1 FROM "volunteers" v WHERE ${amaldagiAzo('v')}
  ) x JOIN "tg_chats" c ON c."id" = x.chat AND c."blocked" IS NOT TRUE LEFT JOIN "tg_notices" n ON n."key" = 'tug-joy:' || x.chat
  WHERE NOT EXISTS (SELECT 1 FROM "officers" o WHERE o."tg_chat_id" = x.chat AND ${FAOL}) AND (NOT ${bor('birth_region')} OR NOT ${bor('birth_date')})`

type Kim = { firstName: string; lastName: string; patronymic: string; birthDate: string; joysiz: boolean }
async function kerakli(chat: number): Promise<Kim | null> {
  const r = (await (await drizzle()).execute(sql`SELECT x.ism, x.fam, x.ota, NOT ${bor('birth_region')} joysiz,
      (SELECT max(k.d) FROM (SELECT "birth_date" d, "first_name" i FROM "memberships" WHERE "tg_chat_id" = ${chat} UNION ALL SELECT "birth_date", "first_name" FROM "volunteers" WHERE "tg_chat_id" = ${chat}) k WHERE k.d ${SANA} AND lower(btrim(k.i)) = lower(btrim(x.ism))) sana
    ${KERAK()} AND x.chat = ${chat} ORDER BY x.tur, x."id" LIMIT 1`)).rows[0]
  return r ? { firstName: String(r.ism), lastName: String(r.fam), patronymic: String(r.ota ?? ''), birthDate: r.sana ? String(r.sana) : '', joysiz: !!r.joysiz } : null
}
const holati = async (chat: number) => (await (await drizzle()).execute(sql`SELECT "matn" FROM "tg_notices" WHERE "key" = ${kalit(chat)}`)).rows[0]?.matn as string | undefined
const qoy = async (key: string, matn: string) => void (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${key}, ${matn}, now(), now()) ON CONFLICT ("key") DO UPDATE SET "matn" = EXCLUDED."matn", "updated_at" = now()`))
const ochir = async (key: string) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${key}`))

export type JoyHolati = { yoqilgan: boolean; kerak: number; soralmagan: number; toldirgan: number }
export async function joyHolati(): Promise<JoyHolati> {
  const r = (await (await drizzle()).execute(sql`SELECT (SELECT count(*)::int FROM "tg_notices" WHERE "key" = ${YOQILGAN}) yoq, (SELECT count(*)::int FROM "tg_notices" WHERE "key" LIKE 'tug-joy:%' AND "matn" = 'tugadi') tugadi,
    count(*)::int kerak, count(*) FILTER (WHERE s.h IS NULL)::int soralmagan FROM (SELECT DISTINCT x.chat, n."matn" h ${KERAK()}) s`)).rows[0]
  return { yoqilgan: Number(r.yoq) > 0, kerak: Number(r.kerak), soralmagan: Number(r.soralmagan), toldirgan: Number(r.tugadi) }
}
export const joyYoqish = (kim: string) => qoy(YOQILGAN, kim)
export const joyOchirish = () => ochir(YOQILGAN)

const ismi = (k: Kim) => [k.firstName, k.patronymic].map((x) => ismShakli(x.trim())).filter(Boolean).join(' ')
const savol = (k: Kim): { text: string; tugma: Tugma[] } =>
  k.birthDate
    ? { text: `Tug‘ilgan sanangiz: ${toliq(k.birthDate)}. Endi tug‘ilgan hududingizni tanlang. Chet elda tug‘ilgan bo‘lsangiz, “Xorijiy davlat”ni bosing.`, tugma: j(HUDUDLAR) }
    : { text: 'Tug‘ilgan sanangizni tanlang: avval yil, keyin oy va kun.', tugma: [{ text: 'Sanani tanlash', callback_data: 'j:y' }] }

/** Javob saqlangach: shu odamdan (yoki shu hisobdagi boshqa odamdan) yana so‘raladigani bo‘lsa so‘raladi, bo‘lmasa yakunlanadi */
async function davom(chat: TgChat, oldin: Kim, msg: number | undefined, bosh: string): Promise<void> {
  const k = await kerakli(chat.id)
  if (!k) {
    await qoy(kalit(chat.id), 'tugadi')
    return void (await korsat(chat, msg, `${bosh}\n\nRahmat, ma’lumotlaringiz to‘liq saqlandi. Ularni kabinetingizdagi “Ma’lumotlarim” bo‘limida ko‘rishingiz mumkin: ${SITE}/uz/kabinet/malumotlarim`))
  }
  const s = savol(k)
  await korsat(chat, msg, `${bosh}\n\n${ismi(k) === ismi(oldin) ? '' : `${ismi(k)}: `}${s.text}`, s.tugma)
}
async function joyYoz(chat: TgChat, k: Kim, joy: TugJoy, msg?: number): Promise<void> {
  await ochir(`${kalit(chat.id)}:davlat`)
  await tugYoz(chat.id, k, joy)
  await davom(chat, k, msg, `Tug‘ilgan joyingiz saqlandi: ${tugJoyMatni(joy)}.`)
}

async function bittasidanSora(id: number, eslatma: boolean): Promise<boolean> {
  const k = await kerakli(id)
  if (!k) return false
  const chat = await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true })
  const s = savol(k)
  await matnYubor(chat, `Hurmatli ${ismi(k)}!\n\n${eslatma ? 'Tug‘ilgan joyingiz hali ko‘rsatilmagan.' : 'Ittifoq a’zolari va volontyorlarining ma’lumotlarini to‘ldiryapmiz.'} Bir daqiqa vaqt oladi, ma’lumot saytda ko‘rsatilmaydi.\n\n${s.text}`, undefined, s.tugma)
  return true
}

/** Navbatdagilardan so‘raydi, bir martada `BIR_DAQIQADA` tadan, 9:00 dan 21:00 gacha. Javob bermaganga bir marta eslatadi */
export async function joySora(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21) return 0
  const d = await drizzle()
  if (!(await d.execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${YOQILGAN}`)).rows.length) return 0
  const l = (await d.execute(sql`SELECT * FROM (SELECT DISTINCT x.chat id, n."matn" h, n."updated_at" vaqt ${KERAK()}) y
    WHERE y.h IS NULL OR (y.h = 'soraldi' AND y.vaqt < now() - make_interval(days => ${ESLATMA_KUN})) ORDER BY y.h NULLS FIRST, y.id LIMIT ${BIR_DAQIQADA}`)).rows as { id: number; h: string | null }[]
  let n = 0
  for (const x of l) {
    // belgi yuborishdan oldin qo‘yiladi: server o‘rtada to‘xtasa ham ikki marta so‘ralmaydi
    const band = x.h
      ? await d.execute(sql`UPDATE "tg_notices" SET "matn" = 'eslatildi', "updated_at" = now() WHERE "key" = ${kalit(x.id)} AND "matn" = 'soraldi' RETURNING "key"`)
      : await d.execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${kalit(x.id)}, 'soraldi', now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    try {
      if (await bittasidanSora(x.id, !!x.h)) n++
    } catch (e) {
      if (!vaqtincha(e)) continue // bloklagan bo‘lsa, matnYubor o‘zi belgilagan
      // aniq bormagan: keyingi daqiqada qayta uriniladi
      if (x.h) await d.execute(sql`UPDATE "tg_notices" SET "matn" = 'soraldi', "updated_at" = now() - make_interval(days => ${ESLATMA_KUN + 1}) WHERE "key" = ${kalit(x.id)}`)
      else await ochir(kalit(x.id))
      break
    }
  }
  return n
}

const sodda = (s: string) => toJoriyAlifbo(s).toLowerCase().replace(/[‘’ʻʼ'`]/g, '').replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()
const ozak = (s: string) => sodda(s).replace(/ (viloyati|shahri|tumani|respublikasi)$/, '')
/** Tugma o‘rniga yozilgan manzil: “Samarqand viloyati, Jomboy tumani”. Boshqa gap qo‘shilgan bo‘lsa — null: xabar xodimga boradi */
export function manzilOqi(matn: string): { hudud: string; tuman?: string } | null {
  if (matn.length > 80 || matn.includes('?')) return null
  let s = ` ${sodda(matn)} `
  const ol = (x: string) => {
    const o = ` ${ozak(x)} `
    if (!s.includes(o)) return false
    s = s.replace(o, ' ')
    return true
  }
  const hudud = TUG_HUDUDLAR.find((x) => x !== XORIJ && x !== TUMANSIZ && s.includes(` ${ozak(x)} vil`) && ol(x)) ?? TUG_HUDUDLAR.find((x) => x !== XORIJ && ol(x))
  const qayerda = hudud ? [hudud] : Object.keys(TUMANLAR)
  const topildi = qayerda.flatMap((h) => (TUMANLAR[h] ?? []).filter((x) => s.includes(` ${ozak(x)} `)).map((t) => ({ h, t })))
  // bir xil nomli shahar va tuman: qaysi biri yozilgani aytilgan bo‘lsa, o‘sha
  const aniq = topildi.filter((x) => s.includes(` ${sodda(x.t)} `))
  const t = aniq.length === 1 ? aniq[0] : topildi.length === 1 ? topildi[0] : null
  if (t) ol(t.t)
  const qoldi = s.replace(/\b(viloyati?|vil|shahri?|shahar|tumani?|tuman|respublikasi|men|da|dan|tugilgan\w*|ga)\b/g, '').replace(/\s/g, '')
  if (qoldi.length > 2 || (!hudud && !t)) return null
  return { hudud: hudud ?? t!.h, ...(t ? { tuman: t.t } : {}) }
}

const tumanSora = (chat: TgChat, hudud: string, msg?: number) => {
  const v = TUG_HUDUDLAR.indexOf(hudud)
  return korsat(chat, msg, `${hudud}. Tug‘ilgan tuman yoki shahringizni tanlang.`, TUMANLAR[hudud].map((x, i) => ({ text: x, callback_data: `j:t:${v}:${i}` })), 2, { text: 'Hududlarga qaytish', callback_data: 'j:v' })
}

/** So‘ralgan odam sana, manzil yoki davlat nomini yozdimi. O‘xshamasa — false: xabar odatdagi yo‘ldan boradi */
export async function joyMatni(chat: TgChat, matn: string, key: string): Promise<boolean> {
  const sana = sanaOqi(matn, bugunSana())
  const nom = toJoriyAlifbo(matn.trim().replace(/\s+/g, ' ')).slice(0, 100)
  const manzil = sana ? null : manzilOqi(nom)
  if (!sana && !manzil && !davlatTogri(nom)) return false
  const h = await holati(chat.id)
  if (!h || h === 'tugadi') return false
  const k = await kerakli(chat.id)
  if (!k) return false
  const davlat = !sana && !manzil && (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${`${kalit(chat.id)}:davlat`} AND "updated_at" > now() - interval '1 day'`)).rows.length > 0
  if (sana ? !!k.birthDate : !(davlat || (manzil && k.birthDate))) return false
  if (!(await yoz(chat.id, { dir: 'in', text: matn.slice(0, 200), key, botda: true }))) return true
  if (sana) await ('xato' in sana ? matnYubor(chat, YOL[sana.xato]) : matnYubor(chat, tasdiq(sana.sana).text, undefined, j(tasdiq(sana.sana).tugma)))
  else if (davlat) await joyYoz(chat, k, { birthRegion: XORIJ, birthDistrict: nom })
  else {
    const joy = tugJoyOqi(manzil!.hudud, manzil!.tuman ?? '')
    await ('xato' in joy ? tumanSora(chat, manzil!.hudud) : joyYoz(chat, k, joy))
  }
  return true
}

export async function joyTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  if (!(await holati(chat.id))) return undefined
  const k = await kerakli(chat.id)
  if (!k) return void (await korsat(chat, msg, 'Ma’lumotlaringiz to‘liq, rahmat!'))
  const q = /^j:(?:y(?::(\d{4}))?|m:(\d{4})|k:(\d{4}):(1[0-2]|[1-9])|d:(\d{4})(\d{2})(\d{2}))$/.exec(data)
  if (q) {
    const t: Tanlov = q[2] ? oylar(Number(q[2])) : q[3] ? kunlar(Number(q[3]), Number(q[4])) : q[5] ? { ...tasdiq(`${q[5]}-${q[6]}-${q[7]}`), ustun: 2 } : yillar(Number(q[1]) || 9999)
    return void (await korsat(chat, msg, t.text, j(t.tugma), t.ustun, t.orqa && j([t.orqa])[0]))
  }
  if (data === 'j:v') return void (await korsat(chat, msg, 'Tug‘ilgan hududingizni tanlang.', j(HUDUDLAR)))
  const s = /^j:h:(\d{4})(\d{2})(\d{2})$/.exec(data)
  if (s) {
    const sana = `${s[1]}-${s[2]}-${s[3]}`
    const t = sanaTogri(sana) ? sanaOqi(sana, bugunSana()) : null
    if (!t || 'xato' in t) return undefined
    // guvohnomadagi sana bu yerda o‘zgarmaydi: faqat bo‘sh turgani to‘ldiriladi
    if (k.birthDate) return void (await davom(chat, k, msg, `Tug‘ilgan sanangiz: ${toliq(k.birthDate)}.`))
    await (await drizzle()).execute(sql`UPDATE "volunteers" SET "birth_date" = ${t.sana}, "birth_year" = ${Number(t.sana.slice(0, 4))} WHERE "tg_chat_id" = ${chat.id} AND lower(btrim("first_name")) = lower(btrim(${k.firstName})) AND ("birth_date" IS NULL OR NOT "birth_date" ${SANA})`)
    await davom(chat, k, msg, `Tug‘ilgan sanangiz saqlandi: ${toliq(t.sana)}.`)
    return 'Saqlandi'
  }
  const v = /^j:([vt]):(\d{1,2})(?::(\d{1,2}))?$/.exec(data)
  const hudud = v && TUG_HUDUDLAR[Number(v[2])]
  if (!v || !hudud) return undefined
  if (v[1] === 'v' && hudud === XORIJ) {
    await qoy(`${kalit(chat.id)}:davlat`, 'kut')
    return void (await korsat(chat, msg, 'Tug‘ilgan davlatingiz nomini lotin yozuvida yozib yuboring. Masalan: Qozog‘iston', [{ text: 'Hududlarga qaytish', callback_data: 'j:v' }]))
  }
  if (v[1] === 'v' && hudud !== TUMANSIZ) {
    await ochir(`${kalit(chat.id)}:davlat`)
    return void (await tumanSora(chat, hudud, msg))
  }
  const joy = tugJoyOqi(hudud, TUMANLAR[hudud]?.[Number(v[3])] ?? '')
  if ('xato' in joy) return undefined
  await joyYoz(chat, k, joy, msg)
  return 'Saqlandi'
}

export function joyTaymeri(): void {
  let band = false
  setInterval(() => {
    if (band) return
    band = true
    void joySora(new Date(Date.now() + 5 * 3600 * 1000).getUTCHours())
      .catch((e) => logError('tug-joy', e))
      .finally(() => (band = false))
  }, 60_000)
}
