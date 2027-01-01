import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { drizzle } from '@/lib/tgchat/yozish'

import type { Role } from './menu'
import { navbatSoni } from './suhbat'
import { kunOldin } from './vaqt'

export type Ish = { kalit: string; n: number; t: string; /** papkadagi qisqa nomi */ q: string; izoh: string; href: string; shoshilinch: boolean }

const beri = (v: unknown) => {
  if (!v) return ''
  const k = kunOldin(new Date(String(v)))
  return k > 0 ? `eng eskisi ${k} kundan beri kutmoqda` : 'hammasi bugun kelgan'
}

/** Koordinator arizasi Kengashga yetakchi ko‘rgandan keyin keladi (inbox.ts dagi `kutSharti` bilan bir xil); yetakchisi yo‘q OTTlarniki alohida sanaladi */
export const KELGAN = sql`("post"::text NOT IN (${sql.join(YETAKCHI_KORADI.map((p) => sql`${p}`), sql`, `)}) OR "leader_review" IS NOT NULL)`

const QISQA: Record<string, string> = { kech: 'Muddati o‘tgan', mur: 'Murojaatlar', natija: 'Yetakchi natijalari', yet: 'Yetakchilar', koo: 'Koordinatorlar', yoq: 'Yetakchisiz OTTlardan', mud: 'Muddati tugayotganlar', azo: 'A’zolik arizalari', bos: 'A’zolik bosqichi', vol: 'Volontyorlar', yut: 'Yutuqlar', sor: 'Yetakchi so‘rovlari', mat: 'Materiallar', eti: 'E’tirozlar', xat: 'Matn xatolari' }

/** Xodimning bugungi ishlari: muddati o‘tgani birinchi, keyin odam javob kutayotgani, so‘ng qarorlar. Ish yo‘q bo‘lgan tur ko‘rinmaydi */
export async function bugungiIshlar(role: Role): Promise<Ish[]> {
  const db = await drizzle()
  const kiruvchi = role === 'admin' || role === 'operator'
  const kontent = role === 'admin' || role === 'muharrir'
  const bugun = bugunSana()
  const MUD = sql`"status"::text = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "cert_valid_until" BETWEEN ${bugun} AND ${uzaytirishKuni()}`
  const navbat = kiruvchi ? await navbatSoni() : null
  const r = (
    await db.execute(sql`SELECT
      (SELECT count(*) FROM "appeals" WHERE "ijro"::text = 'yetakchida' AND "ijro_muddat" < ${bugun})::int AS kech, (SELECT min("ijro_muddat") FROM "appeals" WHERE "ijro"::text = 'yetakchida' AND "ijro_muddat" < ${bugun}) AS kech_v,
      (SELECT count(*) FROM "appeals" WHERE "ijro"::text = 'natija')::int AS natija, (SELECT min("ijro_at") FROM "appeals" WHERE "ijro"::text = 'natija') AS natija_v,
      (SELECT count(*) FROM "officers" WHERE "status"::text = 'yangi' AND "post"::text = 'yetakchi')::int AS yet, (SELECT min("created_at") FROM "officers" WHERE "status"::text = 'yangi' AND "post"::text = 'yetakchi') AS yet_v,
      (SELECT count(*) FROM "officers" WHERE "status"::text = 'yangi' AND "post"::text <> 'yetakchi' AND ${KELGAN})::int AS koo, (SELECT min("created_at") FROM "officers" WHERE "status"::text = 'yangi' AND "post"::text <> 'yetakchi' AND ${KELGAN}) AS koo_v,
      (SELECT count(*) FROM "officers" WHERE "status"::text = 'yangi' AND NOT ${KELGAN})::int AS yoq, (SELECT min("created_at") FROM "officers" WHERE "status"::text = 'yangi' AND NOT ${KELGAN}) AS yoq_v,
      (SELECT count(*) FROM "officers" WHERE "post"::text = 'yetakchi' AND ${MUD})::int AS mud, (SELECT min("cert_valid_until") FROM "officers" WHERE "post"::text = 'yetakchi' AND ${MUD}) AS mud_v,
      (SELECT count(*) FROM "officers" WHERE "status"::text = 'yangi' AND "leader_review"::text = 'ha')::int AS koo_ha,
      (SELECT count(*) FROM "memberships" WHERE "status"::text = 'tekshir')::int AS azo, (SELECT min("created_at") FROM "memberships" WHERE "status"::text = 'tekshir') AS azo_v,
      (SELECT count(*) FROM "level_requests" WHERE "status"::text = 'yangi')::int AS bos, (SELECT min("created_at") FROM "level_requests" WHERE "status"::text = 'yangi') AS bos_v,
      (SELECT count(*) FROM "volunteers" WHERE "status"::text = 'yangi')::int AS vol, (SELECT min("created_at") FROM "volunteers" WHERE "status"::text = 'yangi') AS vol_v,
      (SELECT count(*) FROM "achievements" WHERE "status"::text = 'yangi')::int AS yut, (SELECT min("created_at") FROM "achievements" WHERE "status"::text = 'yangi') AS yut_v,
      (SELECT count(*) FROM "leader_requests" WHERE "status"::text = 'kutmoqda')::int AS sor, (SELECT min("created_at") FROM "leader_requests" WHERE "status"::text = 'kutmoqda') AS sor_v,
      (SELECT count(*) FROM "org_materials" WHERE "status"::text IN ('navbatda', 'korilmoqda'))::int AS mat, (SELECT min("updated_at") FROM "org_materials" WHERE "status"::text IN ('navbatda', 'korilmoqda')) AS mat_v,
      (SELECT count(*) FROM "org_appeals" WHERE "status"::text = 'yangi')::int AS eti,
      (SELECT count(*) FROM "text_errors" WHERE "status"::text = 'yangi')::int AS xat, (SELECT min("created_at") FROM "text_errors" WHERE "status"::text = 'yangi') AS xat_v`)
  ).rows[0]
  const K = '/boshqaruv/kiruvchi'
  const q = (kalit: string, t: string, href: string, kim: boolean, izoh?: string, shoshilinch = false): Ish => ({ kalit, q: QISQA[kalit] ?? t, n: kim ? Number(r[kalit] ?? 0) : 0, t, href, izoh: izoh ?? beri(r[`${kalit}_v`]), shoshilinch })
  const admin = role === 'admin'
  return [
    q('kech', 'Yetakchida muddati o‘tgan murojaatlar', '/boshqaruv/ijro?bolim=kech', kiruvchi, 'yetakchiga eslating yoki o‘zingiz javob bering', true),
    { kalit: 'mur', q: QISQA.mur, n: navbat?.n ?? 0, t: 'Javob kutayotgan murojaat va savollar', izoh: beri(navbat?.eski), href: '/boshqaruv/suhbatlar', shoshilinch: false },
    q('natija', 'Yetakchi natijasi bo‘yicha qaror', '/boshqaruv/ijro?bolim=natija', kiruvchi),
    q('yet', 'Yetakchi arizalari', `${K}/yetakchilar?faoliyat=yetakchi`, admin),
    q('koo', 'Koordinator arizalari', `${K}/yetakchilar?faoliyat=koordinator`, admin, [Number(r.koo_ha) > 0 ? `${r.koo_ha} tasini yetakchi tasdiqlagan` : '', beri(r.koo_v)].filter(Boolean).join(', ')),
    q('yoq', 'Yetakchisi yo‘q OTTlardan koordinator arizalari', `${K}/yetakchilar?holat=yetakchisiz`, admin),
    q('mud', 'Guvohnomasi 30 kun ichida tugaydigan yetakchilar', `${K}/yetakchilar?holat=muddat&faoliyat=yetakchi`, admin, r.mud_v ? `birinchisi ${nuqtali(String(r.mud_v))} da tugaydi` : ''),
    q('azo', 'Tekshirish kerak bo‘lgan a’zolik arizalari', `${K}/azolik`, admin),
    q('bos', 'A’zolik bosqichi arizalari', `${K}/bosqichlar`, admin),
    q('vol', 'Volontyorlik arizalari', `${K}/volontyorlik`, kiruvchi),
    q('yut', 'Tekshiriladigan yutuqlar', `${K}/yutuqlar`, kiruvchi),
    q('sor', 'Yetakchi kabinetidan kelgan so‘rovlar', '/boshqaruv/yetakchi-kabinetlari', admin),
    q('mat', 'Tashkilot materiallari', '/boshqaruv/materiallar', kontent),
    q('eti', 'Reyting bo‘yicha e’tirozlar', '/boshqaruv/reyting', kontent, ''),
    q('xat', 'Saytdagi matn xatolari', `${K}/matn-xatolari`, kiruvchi),
  ].filter((x) => x.n > 0)
}
