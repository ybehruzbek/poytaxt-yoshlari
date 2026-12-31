import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { logError } from '@/lib/log-error'
import { mavzuBelgisi } from '@/lib/mavzu'
import { drizzle } from '@/lib/tgchat/yozish'

import { KELGAN } from './bugun'
import type { Role } from './menu'
import { suhbatlar } from './suhbat'

/** Navbatdagi bitta ish: kimdan, nima haqida, qachondan beri. `kalit` — “Bugungi ishlar”dagi turi (bugun.ts) */
export type NavbatIshi = { id: string; kalit: string; kim: string; joy: string; surat: string | null; mazmun: string; tur: string; vaqt: string; amal: string; href: string }

const K = '/boshqaruv/kiruvchi'
const azoSurati = (id: unknown) => (id ? `/api/xodim/guvohnoma/azo/${Number(id)}/surat.webp` : null)

/** Hamma turdagi ishlar bitta ro‘yxatda, eng ko‘p kutgani birinchi. Har rol faqat o‘zi qaror qiladiganini ko‘radi */
export async function navbatRoyxati(role: Role, soni = 7): Promise<NavbatIshi[]> {
  const d = await drizzle()
  const admin = role === 'admin'
  const kiruvchi = admin || role === 'operator'
  const kontent = admin || role === 'muharrir'
  const yoq = sql`SELECT NULL::int, NULL, NULL, NULL, NULL, NULL::int, NULL::timestamptz, NULL::int WHERE false`
  const [r, sx] = await Promise.all([
    d.execute(sql`SELECT * FROM (
      (${kiruvchi && admin ? sql`SELECT o."id", CASE WHEN o."post"::text = 'yetakchi' THEN 'yet' ELSE 'koo' END AS kalit, o."name" AS kim, o."place" AS joy, o."unit" AS mazmun, o."id" AS rahbar, o."created_at" AS vaqt, NULL::int AS azo FROM "officers" o WHERE o."status"::text = 'yangi' AND ${KELGAN} ORDER BY o."created_at" LIMIT ${soni}` : sql`SELECT NULL::int AS id, NULL::text AS kalit, NULL::text AS kim, NULL::text AS joy, NULL::text AS mazmun, NULL::int AS rahbar, NULL::timestamptz AS vaqt, NULL::int AS azo WHERE false`})
      UNION ALL (${admin ? sql`SELECT q."id", 'bos', q."name", q."place", q."level"::text, NULL::int, q."created_at", q."member_id" FROM "level_requests" q WHERE q."status"::text = 'yangi' ORDER BY q."created_at" LIMIT ${soni}` : yoq})
      UNION ALL (${admin ? sql`SELECT m."id", 'azo', m."name", m."place", NULL, NULL::int, m."created_at", m."id" FROM "memberships" m WHERE m."status"::text = 'tekshir' ORDER BY m."created_at" LIMIT ${soni}` : yoq})
      UNION ALL (${kiruvchi ? sql`SELECT v."id", 'vol', v."name", NULL, v."dirs", NULL::int, v."created_at", NULL::int FROM "volunteers" v WHERE v."status"::text = 'yangi' ORDER BY v."created_at" LIMIT ${soni}` : yoq})
      UNION ALL (${kiruvchi ? sql`SELECT y."id", 'yut', y."name", NULL, y."title", NULL::int, y."created_at", (SELECT m."id" FROM "memberships" m WHERE m."tg_chat_id" = y."chat_id" AND m."cert_no" IS NOT NULL LIMIT 1) FROM "achievements" y WHERE y."status"::text = 'yangi' ORDER BY y."created_at" LIMIT ${soni}` : yoq})
      UNION ALL (${kontent ? sql`SELECT t."id", 'mat', t."author_name", t."place", t."title", NULL::int, COALESCE(t."first_sent_at", t."updated_at"), NULL::int FROM "org_materials" t WHERE t."status"::text IN ('navbatda', 'korilmoqda') ORDER BY 7 LIMIT ${soni}` : yoq})
    ) x ORDER BY vaqt LIMIT ${soni}`),
    kiruvchi ? suhbatlar({ tur: 'kut', son: soni }) : [],
  ])
  const TUR: Record<string, [tur: string, amal: string, href: (id: number) => string, mazmun: (m: string) => string]> = {
    yet: ['Yetakchi arizasi', 'Ko‘rib chiqish', (id) => `${K}/yetakchilar?id=${id}`, () => 'Yoshlar yetakchisi guvohnomasiga ariza'],
    koo: ['Koordinator arizasi', 'Ko‘rib chiqish', (id) => `${K}/yetakchilar?id=${id}`, (m) => m || 'Koordinatorlikka ariza'],
    bos: ['A’zolik bosqichi', 'Ko‘rib chiqish', (id) => `${K}/bosqichlar?id=${id}`, (m) => `“${darajaNomi(m)}” bosqichiga ariza`],
    azo: ['A’zolik', 'Ko‘rib chiqish', (id) => `${K}/azolik?id=${id}`, () => 'A’zolik arizasi, tekshirish kerak'],
    vol: ['Volontyorlik', 'Ko‘rib chiqish', (id) => `${K}/volontyorlik?id=${id}`, (m) => `Volontyorlikka ariza${m ? `: ${m.split(';')[0]}` : ''}`],
    yut: ['Yutuq', 'Tekshirish', (id) => `${K}/yutuqlar?id=${id}`, (m) => m],
    mat: ['Material', 'Tekshirish', (id) => `/boshqaruv/materiallar/${id}`, (m) => m || 'Tashkilot materiali'],
  }
  const chatlar = sx.filter((x) => x.id > 0).map((x) => x.id)
  const azo = new Map<number, { id: number; surat: boolean; joy: string }>()
  if (chatlar.length) {
    const a = await d.execute(sql`SELECT DISTINCT ON (m."tg_chat_id") m."tg_chat_id" AS chat, m."id", m."photo_id" IS NOT NULL AS surat, m."place" AS joy FROM "memberships" m
      WHERE m."cert_no" IS NOT NULL AND m."tg_chat_id" IN (SELECT json_array_elements_text(${JSON.stringify(chatlar)}::json)::int) ORDER BY m."tg_chat_id", m."id" DESC`)
    for (const x of a.rows) azo.set(Number(x.chat), { id: Number(x.id), surat: x.surat === true, joy: String(x.joy ?? '') })
  }
  const suratli = new Set((await d.execute(sql`SELECT "id" FROM "memberships" WHERE "photo_id" IS NOT NULL AND "id" IN (SELECT json_array_elements_text(${JSON.stringify(r.rows.map((x) => x.azo).filter(Boolean))}::json)::int)`)).rows.map((x) => Number(x.id)))
  const rahbarli = new Set((await d.execute(sql`SELECT "id" FROM "officers" WHERE "photo_id" IS NOT NULL AND "id" IN (SELECT json_array_elements_text(${JSON.stringify(r.rows.map((x) => x.rahbar).filter(Boolean))}::json)::int)`)).rows.map((x) => Number(x.id)))
  const hammasi: NavbatIshi[] = [
    ...sx.map((x): NavbatIshi => {
      const a = azo.get(x.id)
      return { id: `s${x.id}`, kalit: 'mur', kim: x.kim.replace(/^(A’zo|Yetakchi|Koordinator): /, ''), joy: a?.joy ?? x.telefon ?? '', surat: a?.surat ? azoSurati(a.id) : null, mazmun: x.oxirgi || 'Fayl yubordi', tur: x.murojaat ? `Murojaat № ${x.murojaat}` : mavzuBelgisi(x.mavzu).t, vaqt: x.kutmoqda ?? new Date().toISOString(), amal: 'Javob berish', href: `/boshqaruv/suhbatlar?id=${x.id}` }
    }),
    ...r.rows.map((x): NavbatIshi => {
      const [tur, amal, href, mazmun] = TUR[String(x.kalit)]
      const id = Number(x.id)
      return { id: `${x.kalit}${id}`, kalit: String(x.kalit), kim: String(x.kim || 'Nomsiz'), joy: String(x.joy ?? ''), surat: rahbarli.has(Number(x.rahbar)) ? `/api/xodim/guvohnoma/rahbar/${id}/surat.webp` : suratli.has(Number(x.azo)) ? azoSurati(x.azo) : null, mazmun: mazmun(String(x.mazmun ?? '')), tur, vaqt: new Date(String(x.vaqt)).toISOString(), amal, href: href(id) }
    }),
  ]
  return hammasi.sort((a, b) => a.vaqt.localeCompare(b.vaqt)).slice(0, soni)
}
export const navbatXavfsiz = (role: Role) => navbatRoyxati(role).catch((e) => (logError('navbat', e), [] as NavbatIshi[]))
