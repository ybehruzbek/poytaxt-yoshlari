import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { OLIB_TASHLANDI, SAQLASH_KUNI } from '@/lib/guvohnoma/surat-cheklov'
import { SURAT_SAHIFADA } from '@/lib/guvohnoma/surat-sabab'
import { drizzle } from '@/lib/tgchat/yozish'

import { sanaVaqt } from './vaqt'

/** Amaldagi guvohnomalardagi suratlarni tekshirish navbati. Bitta surat bir marta ko‘riladi (membership_photos.korildi), yangisi yuklansa, yana navbatga tushadi */
export type SuratTuri = 'azo' | 'volontyor' | 'rahbar'
export type SuratQatori = { surat: number; tur: SuratTuri; id: number; ism: string; joy: string; raqam: string; sabab?: string; vaqt?: string }
const HAMMASI = () => sql`(SELECT "photo_id" surat, 'rahbar' tur, 0 n, "id", "name" ism, "place" joy, "cert_no" raqam FROM "officers" WHERE "photo_id" IS NOT NULL AND "status" = 'qabul' AND ${amaldagiAzo('officers')}
  UNION ALL SELECT "photo_id", 'volontyor', 1, "id", "name", "region", "cert_no" FROM "volunteers" WHERE "photo_id" IS NOT NULL AND ${amaldagiAzo('volunteers')}
  UNION ALL SELECT "photo_id", 'azo', 2, "id", "name", "place", "cert_no" FROM "memberships" WHERE "photo_id" IS NOT NULL AND ${amaldagiAzo('memberships')})`
/** Bir surat ikki guvohnomada tursa, bitta katakda chiqadi: koordinatorniki birinchi, talabi qattiqroq */
const NAVBAT = () => sql`(SELECT DISTINCT ON (h.surat) h.* FROM ${HAMMASI()} h JOIN "membership_photos" p ON p."id" = h.surat WHERE p."korildi" IS NULL ORDER BY h.surat, h.n) k`

const qator = (x: Record<string, unknown>): SuratQatori => ({ surat: Number(x.surat), tur: x.tur as SuratTuri, id: Number(x.id), ism: String(x.ism), joy: String(x.joy ?? ''), raqam: String(x.raqam ?? '') })
export async function suratNavbati(tur: SuratTuri): Promise<SuratQatori[]> {
  return (await (await drizzle()).execute(sql`SELECT k.* FROM ${NAVBAT()} WHERE k.tur = ${tur} ORDER BY k.surat LIMIT ${SURAT_SAHIFADA}`)).rows.map(qator)
}
export async function suratSoni(): Promise<Record<SuratTuri, number>> {
  const r = (await (await drizzle()).execute(sql`SELECT k.tur, count(*)::int n FROM ${NAVBAT()} GROUP BY k.tur`)).rows
  const n = (t: SuratTuri) => Number(r.find((x) => x.tur === t)?.n ?? 0)
  return { azo: n('azo'), volontyor: n('volontyor'), rahbar: n('rahbar') }
}

/** Olib tashlangan va hali o‘rniga yangisi qo‘yilmagan suratlar: xato bo‘lsa, qaytariladi */
export async function olinganSuratlar(): Promise<SuratQatori[]> {
  const jadval = (t: 'memberships' | 'volunteers' | 'officers', tur: SuratTuri) => sql`SELECT ${tur}::text tur, d."id", d."name" ism, ${sql.raw(t === 'volunteers' ? 'd."region"' : 'd."place"')} joy, d."cert_no" raqam, j."izoh", j."created_at" vaqt, j."id" jid FROM "xodim_jurnali" j JOIN ${sql.identifier(t)} d ON d."id" = j."yozuv"
    WHERE j."tur" = ${t} AND j."amal" = ${OLIB_TASHLANDI} AND j."created_at" > now() - make_interval(days => ${SAQLASH_KUNI}::int) AND d."photo_id" IS NULL AND ${amaldagiAzo('d')}`
  const r = await (await drizzle()).execute(sql`SELECT * FROM (SELECT DISTINCT ON (h.tur, h.id) h.*, p."id" surat FROM (${jadval('memberships', 'azo')} UNION ALL ${jadval('volunteers', 'volontyor')} UNION ALL ${jadval('officers', 'rahbar')}) h
    JOIN "membership_photos" p ON p."id" = substring(h.izoh from '№ ([0-9]+)$')::int ORDER BY h.tur, h.id, h.jid DESC) x ORDER BY x.vaqt DESC LIMIT ${SURAT_SAHIFADA}`)
  return r.rows.map((x) => ({ ...qator(x), sabab: String(x.izoh).replace(/\s*Avvalgi surat № \d+$/, '').replace(/^Talabga mos emas[:.]\s*/, ''), vaqt: sanaVaqt(String(x.vaqt)) }))
}
