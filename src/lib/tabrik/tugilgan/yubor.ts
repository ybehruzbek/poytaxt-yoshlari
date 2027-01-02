import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { botYoqilgan, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { drizzle } from '@/lib/tgchat/yozish'

import type { Holat } from '../bayramlar'
import { amalda, belgila, ochir, rasmYubor, suhbatgaYoz } from '../yubor'
import { tugilganRasmi, type TugilganOdam } from './rasm'
import { izohOl, jinsOl, kunQosh, oyKunlari, oyna, SOAT_DAN, SOAT_GACHA, type Toifa, toifaOl, TOIFALAR } from './umumiy'

/**
 * Tug‘ilgan kun tabriknomasi har kuni o‘zi boradi. Belgilar `tg_notices`da turadi:
 *   tugilgan:yoqilgan — administrator yoqqan (`matn`da kim);
 *   tugilgan:{sana}:olgan:{chat}:{tug‘ilgan sana} — shu odamga urinilgan: shu yili ikkinchi marta bormaydi;
 *   tugilgan:{sana}:yetdi:… — Telegram qabul qilgan;  tugilgan:{sana}:xato:… — qabul qilmagan, `matn`da sababi.
 * Bitta Telegram hisobida oilaning ikki a’zosi bo‘lsa, har biriga o‘z kunida alohida boradi.
 */
const YOQILGAN = 'tugilgan:yoqilgan'
const kalit = (sana: string, tur: 'olgan' | 'yetdi' | 'xato', kim: string) => `tugilgan:${sana}:${tur}:${kim}`
const SANA = sql.raw(`~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)

/** Berilgan kunlarda tug‘ilganlar. Yetakchi va koordinatorlarda sana yo‘q: o‘sha Telegram hisobidagi shu ismli a’zolik yoki volontyorlik yozuvidan olinadi */
const ROYXAT = (kunlar: string[]) => sql`SELECT DISTINCT ON (x.sana, x.chat, x.tug) x.*, x.chat || ':' || x.tug AS kim, c."chat_id", COALESCE(c."blocked", false) AS blok FROM (
    SELECT s.sana, o."tg_chat_id" chat, b.tug, COALESCE(o."gender"::text, b.jins) jins, o."post"::text post, o."first_name" ism, o."patronymic" ota, o."name" nom, o."cert_no" raqam, o."created_at" qoshilgan, 1 t, o."id"
      FROM "officers" o JOIN LATERAL (
        SELECT z.tug, z.jins FROM (
          SELECT m."birth_date" tug, m."gender"::text jins, 1 n, m."id" FROM "memberships" m WHERE m."tg_chat_id" = o."tg_chat_id" AND m."birth_date" ${SANA} AND lower(btrim(m."first_name")) = lower(btrim(o."first_name"))
          UNION ALL
          SELECT v."birth_date", v."gender"::text, 2, v."id" FROM "volunteers" v WHERE v."tg_chat_id" = o."tg_chat_id" AND v."birth_date" ${SANA} AND lower(btrim(v."first_name")) = lower(btrim(o."first_name"))
        ) z ORDER BY z.n, z."id" DESC LIMIT 1) b ON true
      JOIN ${KUNLAR(kunlar)} ON right(b.tug, 5) = s.ok WHERE o."status" = 'qabul' AND ${amalda('o')}
    UNION ALL
    SELECT s.sana, m."tg_chat_id", m."birth_date", m."gender"::text, NULL, m."first_name", m."patronymic", m."name", m."cert_no", m."created_at", 2, m."id"
      FROM "memberships" m JOIN ${KUNLAR(kunlar)} ON right(m."birth_date", 5) = s.ok WHERE m."birth_date" ${SANA} AND ${amalda('m')}
  ) x JOIN "tg_chats" c ON c."id" = x.chat ORDER BY x.sana, x.chat, x.tug, x.t, x."id" DESC`
/** Sanalar faqat shu faylda hisoblanadi, tashqaridan matn kelmaydi */
const KUNLAR = (l: string[]) => sql.raw(`(VALUES ${l.flatMap((s) => oyKunlari(s).map((k) => `('${s}', '${k}')`)).join(', ')}) s(sana, ok)`)
const HOLATLI = (kunlar: string[]) => sql`(SELECT r.*, y."created_at" AS vaqt, x."matn" AS sabab, o."key" IS NOT NULL AS urinilgan,
    CASE WHEN y."key" IS NOT NULL THEN 'yetdi' WHEN r.blok THEN 'blok' WHEN o."created_at" < now() - interval '5 minutes' OR x."key" IS NOT NULL THEN 'xato' ELSE 'navbat' END AS holat
  FROM (${ROYXAT(kunlar)}) r
    LEFT JOIN "tg_notices" o ON o."key" = 'tugilgan:' || r.sana || ':olgan:' || r.kim
    LEFT JOIN "tg_notices" y ON y."key" = 'tugilgan:' || r.sana || ':yetdi:' || r.kim
    LEFT JOIN "tg_notices" x ON x."key" = 'tugilgan:' || r.sana || ':xato:' || r.kim)`

export type TQator = { sana: string; chat: number; kim: string; nom: string; raqam: string; tug: string; toifa: Toifa; holat: Holat; vaqt: string | null; sabab: string }
type Oluvchi = TQator & { chatId: string; odam: TugilganOdam }
const qator = (x: Record<string, unknown>): Oluvchi => {
  const toifa: Toifa = x.post ? toifaOl(x.post) : 'azo'
  const tug = String(x.tug)
  return {
    sana: String(x.sana), chat: Number(x.chat), kim: String(x.kim), nom: String(x.nom), raqam: String(x.raqam), tug, toifa,
    holat: x.holat as Holat, vaqt: x.vaqt ? new Date(x.vaqt as string).toISOString() : null, sabab: String(x.sabab ?? ''),
    chatId: String(x.chat_id), odam: { ism: String(x.ism ?? ''), ota: String(x.ota ?? ''), tug, toifa, jins: jinsOl(x.jins, x.ota) },
  }
}

/** Shu kuni tug‘ilganlar, holati bilan */
export async function kunRoyxati(sana: string): Promise<TQator[]> {
  const r = await (await drizzle()).execute(sql`SELECT * FROM ${HOLATLI([sana])} h ORDER BY h.t, h.nom`)
  return r.rows.map((x) => {
    const { chatId: _c, odam: _o, ...y } = qator(x)
    return y
  })
}

/** Yaqin kunlar: nechta odam tug‘ilgan kun nishonlaydi va nechtasiga tabrik yetgan */
export async function kunlarSoni(dan: string, necha: number): Promise<{ sana: string; jami: number; yetdi: number }[]> {
  const l = Array.from({ length: necha }, (_, i) => kunQosh(dan, i))
  const r = await (await drizzle()).execute(sql`SELECT h.sana, count(*) FILTER (WHERE h.holat <> 'blok')::int jami, count(*) FILTER (WHERE h.holat = 'yetdi')::int yetdi FROM ${HOLATLI(l)} h GROUP BY 1`)
  return l.map((sana) => {
    const x = r.rows.find((y) => y.sana === sana)
    return { sana, jami: Number(x?.jami ?? 0), yetdi: Number(x?.yetdi ?? 0) }
  })
}

export type TugilganHolati = { yoqilgan: boolean; kim: string; yetdi: number; sanasiz: { toifa: Toifa; jami: number; bor: number }[] }
export async function tugilganHolati(): Promise<TugilganHolati> {
  const d = await drizzle()
  const [b, n, s] = await Promise.all([
    d.execute(sql`SELECT "matn" FROM "tg_notices" WHERE "key" = ${YOQILGAN}`),
    d.execute(sql`SELECT count(*)::int n FROM "tg_notices" WHERE "key" LIKE 'tugilgan:%:yetdi:%'`),
    d.execute(sql`SELECT o."post"::text post, count(*)::int jami, count(*) FILTER (WHERE EXISTS (SELECT 1 FROM "memberships" m WHERE m."tg_chat_id" = o."tg_chat_id" AND m."birth_date" ${SANA} AND lower(btrim(m."first_name")) = lower(btrim(o."first_name")))
        OR EXISTS (SELECT 1 FROM "volunteers" v WHERE v."tg_chat_id" = o."tg_chat_id" AND v."birth_date" ${SANA} AND lower(btrim(v."first_name")) = lower(btrim(o."first_name"))))::int bor
      FROM "officers" o WHERE o."status" = 'qabul' AND ${amalda('o')} GROUP BY 1`),
  ])
  return {
    yoqilgan: b.rows.length > 0,
    kim: String(b.rows[0]?.matn ?? ''),
    yetdi: Number(n.rows[0]?.n ?? 0),
    sanasiz: TOIFALAR.filter((t) => t.v !== 'azo').map(({ v }) => {
      const l = s.rows.filter((x) => toifaOl(x.post) === v)
      return { toifa: v, jami: l.reduce((a, x) => a + Number(x.jami), 0), bor: l.reduce((a, x) => a + Number(x.bor), 0) }
    }),
  }
}

export async function tugilganYoqish(kim: string): Promise<void> {
  await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${YOQILGAN}, ${kim}, now(), now()) ON CONFLICT ("key") DO UPDATE SET "matn" = EXCLUDED."matn", "updated_at" = now()`)
}
export const tugilganOchirish = () => ochir(YOQILGAN)
const yoqilganmi = async () => (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${YOQILGAN}`)).rows.length > 0

/** Toshkent vaqti bilan kunduzimi: kechasi va erta tongda hech kimga bormaydi */
export const kunduzi = (now = new Date()) => {
  const s = new Date(now.getTime() + 5 * 3600 * 1000).getUTCHours()
  return s >= SOAT_DAN && s < SOAT_GACHA
}

/** Bitta odamga. false — aloqa uzilgan, yuborish vaqtincha to‘xtaydi */
async function bittaga(o: Oluvchi, bugun: string): Promise<boolean> {
  const olgan = kalit(o.sana, 'olgan', o.kim)
  if (!(await belgila(olgan))) return true
  try {
    const izoh = izohOl(o.sana, bugun)
    const s = await rasmYubor(o.chatId, await tugilganRasmi(o.odam, o.sana), izoh, 'tugilgan-kun.jpg')
    await belgila(kalit(o.sana, 'yetdi', o.kim))
    await suhbatgaYoz({ t: 'Tug‘ilgan kun', izoh }, { id: o.chat, chatId: o.chatId }, s)
    return true
  } catch (e) {
    if (vaqtincha(e)) {
      await ochir(olgan) // aniq bormagan: keyingi daqiqalarda qayta uriniladi
      return false
    }
    if (e instanceof TgXato && e.kod === 403) await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = true, "updated_at" = now() WHERE "id" = ${o.chat}`)
    else {
      logError('tugilgan', e)
      await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${kalit(o.sana, 'xato', o.kim)}, ${e instanceof TgXato && e.kod ? 'Telegram xabarni qabul qilmadi' : 'Aloqa uzilgan, yetgani noma’lum'}, now(), now()) ON CONFLICT ("key") DO NOTHING`)
    }
    return true
  }
}

const g = globalThis as { __tugilgan?: boolean }
/** Navbatdagilarga yuboradi. Kechikkan kun uchun faqat o‘sha kuni ro‘yxatda bo‘lganlar tabriklanadi: kecha qo‘shilgan odamga o‘tgan kun tabrigi bormaydi */
export async function tugilganTarqat(now = new Date()): Promise<void> {
  if (g.__tugilgan || !botYoqilgan() || !kunduzi(now) || !(await yoqilganmi())) return
  g.__tugilgan = true
  try {
    const bugun = bugunSana(now)
    const r = await (await drizzle()).execute(sql`SELECT * FROM ${HOLATLI(oyna(bugun))} h WHERE h.holat = 'navbat' AND NOT h.urinilgan
      AND (h.sana = ${bugun} OR to_char(h.qoshilgan AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') <= h.sana) ORDER BY h.sana DESC, h.chat`)
    for (const o of r.rows.map(qator)) if (!(await yoqilganmi()) || !(await bittaga(o, bugun))) break
  } catch (e) {
    logError('tugilgan', e)
  } finally {
    g.__tugilgan = false
  }
}

/** Yetmaganlar navbatga qaytariladi. Nechta odam qaytgani */
export async function tugilganQayta(): Promise<number> {
  const d = await drizzle()
  const l = (await d.execute(sql`SELECT h.sana, h.kim FROM ${HOLATLI(oyna(bugunSana()))} h WHERE h.holat = 'xato'`)).rows
  for (const x of l) for (const t of ['olgan', 'xato'] as const) await ochir(kalit(String(x.sana), t, String(x.kim)))
  return l.length
}

/** Sinov: hozirgi faslning sakkizta tabrigi faqat shu Telegram hisobiga boradi va hech qanday belgi qo‘yilmaydi */
export async function tugilganSinovi(chatId: string): Promise<number> {
  const bugun = bugunSana()
  const tug = `${Number(bugun.slice(0, 4)) - 20}${bugun.slice(4)}`
  let n = 0
  for (const { v, t } of TOIFALAR)
    for (const jins of ['erkak', 'ayol'] as const) {
      const odam = { ism: jins === 'erkak' ? 'Odil' : 'Nilufar', ota: jins === 'erkak' ? 'Yusupovich' : 'Anvar qizi', tug, toifa: v, jins }
      await rasmYubor(chatId, await tugilganRasmi(odam, bugun), `SINOV. ${t}, ${jins === 'erkak' ? 'erkaklar' : 'ayollar'} uchun. Bu xabar faqat Sizga yuborildi.\n\n${izohOl(bugun, bugun)}`, 'tugilgan-kun.jpg')
      n++
    }
  return n
}

/** Har daqiqada: bugun va o‘tgan kunlarda tabrik olmaganlar qolgan bo‘lsa, yuboriladi */
export function tugilganTaymeri(): void {
  setInterval(() => void tugilganTarqat(), 60_000)
}
