import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { drizzle } from '@/lib/tgchat/yozish'

import { amaldagiAzo } from './amaldagi-azo'
import { type Daraja, DARAJALAR, isDaraja } from './daraja'
import { bugunSana } from './muddat'

type SQL = ReturnType<typeof sql>

/**
 * Bosqich arizasi hammaga ochiq emas: shart bajarilganini tizim panelda ko‘rsatadi, Kengash arizani ochadi, shundan keyin a’zo topshiradi.
 * Ruxsat a’zolik yozuvida turadi (level_allow, level_allow_at) va ariza yuborilgach yoki muddati o‘tgach tugaydi.
 * Yetakchi va koordinatorga bosqich berilmaydi: uning guvohnomasi bosqichlardan yuqori turadi.
 */
export const RUXSAT_KUN = 30
export const FAOL_TADBIR = 5

const yilOldin = () => `${Number(bugunSana().slice(0, 4)) - 1}${bugunSana().slice(4)}`
/** Amaldagi yetakchi yoki koordinator guvohnomasi bor */
const RAHBAR = () => sql`EXISTS (SELECT 1 FROM "officers" o WHERE o."tg_chat_id" = m."tg_chat_id" AND o."status" = 'qabul' AND ${amaldagiAzo('o')})`
const RUXSATLI = sql`(m."level_allow" IS NOT NULL AND m."level_allow_at" > now() - make_interval(days => ${RUXSAT_KUN}::int))`
const OCHIQ_ARIZA = sql`EXISTS (SELECT 1 FROM "level_requests" q WHERE q."member_id" = m."id" AND q."status"::text IN ('yangi', 'tavsiya', 'anketa'))`
const BOSQICH = sql`COALESCE(m."level"::text, ${DARAJALAR[0].v}::text)`
/** Keyingi bosqich: A’zo → Faol → Tashabbuskor → Peshqadam, sakrab o‘tilmaydi */
const KEYINGI = sql`(CASE ${BOSQICH} ${sql.join(DARAJALAR.slice(0, -1).map((d, i) => sql`WHEN ${d.v} THEN ${DARAJALAR[i + 1].v}`), sql` `)} END)`

/** Oxirgi bir yilda va a’zo bo‘lgandan keyin kelgani tasdiqlangan tadbirlar. Guvohnomasi “qayta olsin” deb almashtirilgan bo‘lsa, a’zolik birinchisidan boshlanadi */
const TADBIR = (): SQL => {
  const boshi = sql`GREATEST(${yilOldin()}::text, (SELECT min(e."cert_issued_at") FROM "memberships" e WHERE e."id" = m."id" OR (e."tg_chat_id" = m."tg_chat_id" AND e."cert_no" IS NOT NULL AND e."cert_reissue" AND e."cert_revoked_at" IS NOT NULL AND e."status"::text <> 'rad')))`
  return sql`((SELECT count(*) FROM "meet_people" p JOIN "meets" t ON t."id" = p."meet_id" WHERE p."chat_id" = m."tg_chat_id" AND p."came_at" IS NOT NULL AND COALESCE(p."hours_added", false) = false
      AND t."status"::text <> 'bekor' AND to_char(t."start" AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') >= ${boshi})
    + (SELECT count(*) FROM "volunteers_hours" h JOIN "volunteers" v ON v."id" = h."_parent_id" WHERE v."tg_chat_id" = m."tg_chat_id" AND v."cert_no" IS NOT NULL AND v."cert_revoked_at" IS NULL AND v."status"::text <> 'rad' AND h."date" >= ${boshi}))::int`
}

export type BosqichHolat = { /** amaldagi yetakchi yoki koordinator: bosqich berilmaydi */ rahbar: boolean; tadbir: number; /** Kengash shu bosqichga arizani ochgan */ ruxsat: Daraja | null; /** ruxsat tugaydigan kun: 2027-02-01 */ gacha: string }
/** A’zoning bosqichdagi holati: sayt, kabinet va bot bir xil ko‘rsatadi */
export async function bosqichHolat(azo: number): Promise<BosqichHolat> {
  const x = (await (await drizzle()).execute(sql`SELECT ${RAHBAR()} rahbar, ${TADBIR()} tadbir, CASE WHEN ${RUXSATLI} AND m."level_allow" = ${KEYINGI} THEN m."level_allow" END ruxsat,
    to_char((m."level_allow_at" + make_interval(days => ${RUXSAT_KUN}::int)) AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') gacha FROM "memberships" m WHERE m."id" = ${azo}`)).rows[0]
  const rahbar = !!x?.rahbar
  return { rahbar, tadbir: Number(x?.tadbir ?? 0), ruxsat: !rahbar && isDaraja(x?.ruxsat) ? x.ruxsat : null, gacha: String(x?.gacha ?? '') }
}

export type Nomzod = { id: number; ism: string; joy: string; raqam: string; bosqich: Daraja; keyingi: Daraja | null; tadbir: number; tashkil: number; loyiha: number; /** hozirgi bosqichi berilgan kun */ beri: string; ruxsat: boolean; gacha: string; ariza: boolean; rahbar: boolean }
const QATOR = () => sql`m."id", m."name" ism, m."place" joy, m."cert_no" raqam, ${BOSQICH} bosqich, ${KEYINGI} keyingi, ${TADBIR()} tadbir,
  (SELECT count(*) FROM "meet_people" p JOIN "meets" t ON t."id" = p."meet_id" WHERE p."chat_id" = m."tg_chat_id" AND p."came_at" IS NOT NULL AND p."role"::text = 'tashkilotchi' AND t."status"::text <> 'bekor')::int tashkil,
  (SELECT count(*) FROM "achievements" y WHERE y."chat_id" = m."tg_chat_id" AND y."kind"::text = 'loyiha' AND y."status"::text <> 'rad')::int loyiha,
  to_char(m."level_at" AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') beri, ${RUXSATLI} ruxsat,
  to_char((m."level_allow_at" + make_interval(days => ${RUXSAT_KUN}::int)) AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') gacha, ${OCHIQ_ARIZA} ariza, ${RAHBAR()} rahbar`
const nomzod = (x: Record<string, unknown>): Nomzod => ({
  id: Number(x.id), ism: String(x.ism), joy: String(x.joy ?? ''), raqam: String(x.raqam ?? ''), bosqich: isDaraja(x.bosqich) ? x.bosqich : 'azo', keyingi: isDaraja(x.keyingi) ? x.keyingi : null,
  tadbir: Number(x.tadbir), tashkil: Number(x.tashkil), loyiha: Number(x.loyiha), beri: String(x.beri ?? ''), ruxsat: !!x.ruxsat, gacha: String(x.gacha ?? ''), ariza: !!x.ariza, rahbar: !!x.rahbar,
})

/**
 * Shartni bajarganlar. Faol — 5 ta tadbir; Tashabbuskor — “Faol” a’zo, loyihasi yoki o‘zi tashkil etgan tadbiri bor;
 * Peshqadam — “Tashabbuskor” bo‘lganiga bir yil to‘lgan. Arizasi ochiq, ruxsat olgan, yetakchi va koordinatorlar kirmaydi.
 */
const MOS: Record<Exclude<Daraja, 'azo'>, SQL> = {
  faol: sql`x.bosqich = 'azo' AND x.tadbir >= ${FAOL_TADBIR}`,
  tashabbuskor: sql`x.bosqich = 'faol' AND (x.loyiha > 0 OR x.tashkil > 0)`,
  peshqadam: sql`x.bosqich = 'tashabbuskor'`,
}
const NOMZOD = (d: Exclude<Daraja, 'azo'>) => {
  const oldingi = DARAJALAR[DARAJALAR.findIndex((x) => x.v === d) - 1].v
  const yil = d === 'peshqadam' ? sql`AND to_char(m."level_at" AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') <= ${yilOldin()}` : sql``
  // avval arzon shart: tadbirga kelmagan minglab a’zoning tarixi hisoblanmaydi
  const kelgan = d === 'faol' ? sql`AND m."tg_chat_id" IN (SELECT "chat_id" FROM "meet_people" WHERE "came_at" IS NOT NULL UNION SELECT v."tg_chat_id" FROM "volunteers" v JOIN "volunteers_hours" h ON h."_parent_id" = v."id")` : sql``
  return sql`(SELECT ${QATOR()} FROM "memberships" m WHERE ${amaldagiAzo('m')} AND m."tg_chat_id" IS NOT NULL AND ${BOSQICH} = ${oldingi} ${yil} ${kelgan}) x WHERE ${MOS[d]} AND NOT x.ruxsat AND NOT x.ariza AND NOT x.rahbar`
}

export const NOMZOD_MAX = 200
export async function nomzodlar(d: Exclude<Daraja, 'azo'>): Promise<Nomzod[]> {
  return (await (await drizzle()).execute(sql`SELECT x.* FROM ${NOMZOD(d)} ORDER BY x.tadbir DESC, x."id" LIMIT ${NOMZOD_MAX}`)).rows.map(nomzod)
}
export async function nomzodSoni(): Promise<Record<Exclude<Daraja, 'azo'>, number> & { ruxsat: number }> {
  const r = (await (await drizzle()).execute(sql`SELECT (SELECT count(*) FROM ${NOMZOD('faol')})::int faol, (SELECT count(*) FROM ${NOMZOD('tashabbuskor')})::int tashabbuskor, (SELECT count(*) FROM ${NOMZOD('peshqadam')})::int peshqadam,
    (SELECT count(*) FROM "memberships" m WHERE ${RUXSATLI} AND ${amaldagiAzo('m')})::int ruxsat`)).rows[0]
  return { faol: Number(r.faol), tashabbuskor: Number(r.tashabbuskor), peshqadam: Number(r.peshqadam), ruxsat: Number(r.ruxsat) }
}
/** Ariza ochilgan, lekin hali topshirmaganlar */
export async function ruxsatOlganlar(): Promise<Nomzod[]> {
  return (await (await drizzle()).execute(sql`SELECT ${QATOR()} FROM "memberships" m WHERE ${RUXSATLI} AND ${amaldagiAzo('m')} ORDER BY m."level_allow_at" LIMIT ${NOMZOD_MAX}`)).rows.map(nomzod)
}
/** Istalgan a’zoni ismi yoki raqami bo‘yicha topish: Kengash ro‘yxatda yo‘q a’zoga ham arizani ocha oladi */
export async function azoTop(q: string): Promise<Nomzod[]> {
  const s = q.trim().slice(0, 80)
  if (s.length < 3) return []
  const like = `%${s.replace(/[\\%_]/g, '\\$&').replace(/['‘’ʻʼ`]/g, '_')}%`
  return (await (await drizzle()).execute(sql`SELECT ${QATOR()} FROM "memberships" m WHERE ${amaldagiAzo('m')} AND m."tg_chat_id" IS NOT NULL AND (m."name" ILIKE ${like} OR m."cert_no" ILIKE ${like}) ORDER BY m."name" LIMIT 20`)).rows.map(nomzod)
}

/** Kengash arizani ochadi. Shart bazaning o‘zida tekshiriladi: shu orada ariza bergan, bosqichi o‘zgargan yoki koordinator bo‘lganlar o‘tkazib yuboriladi */
export async function ruxsatYoz(idlar: number[], kim: string): Promise<{ id: number; chat: number; token: string; daraja: Daraja; gacha: string }[]> {
  const r = await (await drizzle()).execute(sql`UPDATE "memberships" m SET "level_allow" = ${KEYINGI}, "level_allow_at" = now(), "level_allow_by" = ${kim}
    WHERE m."id" IN (SELECT json_array_elements_text(${JSON.stringify(idlar)}::json)::int) AND ${amaldagiAzo('m')} AND m."tg_chat_id" IS NOT NULL AND ${KEYINGI} IS NOT NULL AND NOT ${RUXSATLI} AND NOT ${OCHIQ_ARIZA} AND NOT ${RAHBAR()}
    RETURNING m."id", m."tg_chat_id" chat, m."cert_token" token, m."level_allow" daraja, to_char((m."level_allow_at" + make_interval(days => ${RUXSAT_KUN}::int)) AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD') gacha`)
  return r.rows.flatMap((x) => (isDaraja(x.daraja) ? [{ id: Number(x.id), chat: Number(x.chat), token: String(x.token), daraja: x.daraja, gacha: String(x.gacha) }] : []))
}
/** Ruxsat tugadi: ariza yuborildi yoki Kengash uni qaytarib oldi */
export async function ruxsatTugat(azo: number): Promise<boolean> {
  return (await (await drizzle()).execute(sql`UPDATE "memberships" SET "level_allow" = NULL, "level_allow_at" = NULL, "level_allow_by" = NULL WHERE "id" = ${azo} AND "level_allow" IS NOT NULL RETURNING "id"`)).rows.length > 0
}

const ISHLAR: Record<Daraja, string> = {
  azo: '',
  faol: 'A’zo bo‘lganingizdan keyin qatnashgan kamida 5 ta tadbirni yozing: nomi, sanasi va joyi.',
  tashabbuskor: 'Amalga oshirgan g‘oya yoki loyihangizni yozing: nima qildingiz, qachon va natijasi qanday bo‘ldi.',
  peshqadam: 'Bir yil davomida qilgan ishlaringizni va yoshlarni qanday birlashtirganingizni yozing.',
}
/** Ruxsat xabaridagi qadamlar */
export const bosqichYuborishTartibi = (d: Daraja) => `Qanday topshiriladi:\n1. Pastdagi “Ariza topshirish” tugmasini bosing.\n2. ${ISHLAR[d]}\n3. Surat, sertifikat yoki boshqa dalilni biriktiring, 3 tagacha.\n4. “Arizani yuborish” tugmasini bosing.`
