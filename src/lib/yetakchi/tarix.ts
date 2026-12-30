import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from '@/lib/guvohnoma/muddat'
import { drizzle } from '@/lib/tgchat/yozish'
import type { LeaderRequest, Officer } from '@/payload-types'

import type { Farq } from './malumot'

/** A’zo guvohnomasidagi tuzatishlar xodimlar jurnalida turadi: faqat shu ikki amal yetakchiga ko‘rinadi, to‘xtatilgan urinish izohi emas */
export const SHAXS_TUZATILDI = 'Yetakchi a’zoning ismi yoki tug‘ilgan sanasini tuzatdi'
export const MALUMOT_TUZATILDI = 'Yetakchi guvohnoma ma’lumotini tuzatdi'

export const TARIX = { hammasi: 'Hammasi', azo: 'A’zolar', koordinator: 'Koordinatorlar', ozim: 'O‘z ma’lumotim' } as const
export type TarixTuri = keyof typeof TARIX
export const isTarixTuri = (x: unknown): x is TarixTuri => typeof x === 'string' && Object.hasOwn(TARIX, x)

export type TarixQator = { kalit: string; tur: Exclude<TarixTuri, 'hammasi'>; ism: string; nima: string; kim: string; vaqt: string; holat: LeaderRequest['status']; farq: Pick<Farq, 't' | 'eski' | 'yangi'>[] }

const NIMA: Record<LeaderRequest['kind'], string> = { sahifa: 'Saytdagi sahifa', biriktirish: 'Saytdagi sahifani biriktirish', yetakchi: 'Yetakchining ma’lumoti', koordinator: 'Koordinatorning ma’lumoti', chiqarish: 'Tarkibdan chiqarish' }
const BIR = 25
// a’zoning tug‘ilgan sanasi kabinet ro‘yxatlarida ko‘rsatilmaydi: tarixda ham faqat o‘zgargani aytiladi
const MAXFIY = 'Tug‘ilgan sanasi'

/** Jurnaldagi “Ismi: A → B; Surat almashtirildi (avvalgisi № 5)” yozuvini qatorlarga ajratadi */
export function izohFarqi(izoh: string): TarixQator['farq'] {
  return izoh.split('; ').flatMap((x) => {
    const m = /^([^:]{1,60}): (.*?) → (.*)$/s.exec(x)
    // uzun izoh jurnalda qisqartiriladi: chala qolgan oxirgi bo‘lak ko‘rsatilmaydi
    if (!m) return x.startsWith('Surat almashtirildi') ? [{ t: 'Surat', eski: '', yangi: 'Yangi surat qo‘yildi' }] : []
    if (m[1] === MAXFIY) return { t: m[1], eski: '', yangi: 'o‘zgartirildi' }
    return { t: m[1], eski: m[2] === 'yo‘q' ? '' : m[2], yangi: m[3] === 'yo‘q' ? '' : m[3] }
  })
}

/** Shu tashkilotda yetakchi qilgan o‘zgarishlar (boshqa tashkilotdan o‘tgan a’zoning avvalgi yetakchisi qilgani ko‘rinmaydi). O‘zining ma’lumoti faqat o‘ziga ko‘rinadi: keyingi yetakchi avvalgisinikini ko‘rmaydi */
export async function tarix(y: Officer, tur: TarixTuri, betIn: number): Promise<{ l: TarixQator[]; bet: number; betlar: number; jami: number }> {
  const d = await drizzle()
  const hammasi = sql`(
    SELECT 'k' || r."id" kalit, CASE WHEN r."kind"::text IN ('koordinator', 'chiqarish') THEN 'koordinator' ELSE 'ozim' END tur, r."target_name" ism, r."kind"::text nima, o."name" kim, r."created_at" vaqt, r."status"::text holat, r."data" farq, NULL::text izoh
      FROM "leader_requests" r LEFT JOIN "officers" o ON o."id" = r."leader_id" WHERE r."place" = ${y.place} AND (r."kind"::text IN ('koordinator', 'chiqarish') OR r."leader_id" = ${y.id})
    UNION ALL
    SELECT 'a' || j."id", 'azo', m."name", 'azo', regexp_replace(j."kim", '^Yetakchi: ', ''), j."created_at", 'bajarildi', NULL::jsonb, j."izoh"
      FROM "xodim_jurnali" j JOIN "memberships" m ON m."id" = j."yozuv" WHERE j."tur"::text = 'memberships' AND j."amal" IN (${SHAXS_TUZATILDI}, ${MALUMOT_TUZATILDI}) AND m."place" = ${y.place}
        AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()})
        AND EXISTS (SELECT 1 FROM "officers" l WHERE l."post" = 'yetakchi' AND l."place" = ${y.place} AND l."cert_no" IS NOT NULL AND j."kim" = 'Yetakchi: ' || l."name")) t`
  const shart = tur === 'hammasi' ? sql`true` : sql`t.tur = ${tur}`
  const jami = Number((await d.execute(sql`SELECT count(*) n FROM ${hammasi} WHERE ${shart}`)).rows[0]?.n ?? 0)
  const betlar = Math.max(1, Math.ceil(jami / BIR))
  const bet = Math.min(betlar, Math.max(1, Math.floor(betIn) || 1))
  const r = await d.execute(sql`SELECT * FROM ${hammasi} WHERE ${shart} ORDER BY t.vaqt DESC, t.kalit DESC LIMIT ${BIR} OFFSET ${(bet - 1) * BIR}`)
  return {
    jami,
    bet,
    betlar,
    l: r.rows.map((x) => ({
      kalit: String(x.kalit),
      tur: x.tur as TarixQator['tur'],
      ism: String(x.ism ?? ''),
      nima: x.nima === 'azo' ? 'A’zoning guvohnomasi' : NIMA[x.nima as LeaderRequest['kind']],
      kim: String(x.kim ?? ''),
      vaqt: new Date(x.vaqt as string).toISOString(),
      holat: x.holat as TarixQator['holat'],
      farq: x.izoh != null ? izohFarqi(String(x.izoh)) : ((Array.isArray(x.farq) ? x.farq : []) as Farq[]).filter((f) => f.k !== 'avvalgi').map(({ t, eski, yangi }) => ({ t, eski, yangi })),
    })),
  }
}
