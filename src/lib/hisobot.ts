import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { cache } from 'react'

import { amaldagiAzo } from '@/lib/guvohnoma/amaldagi-azo'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { drizzle } from '@/lib/tgchat/yozish'

import { type Davr, type Koord, koordSoni, type Kun, kunlik, type OttQator, tarkib, yonalishlar } from './hisobot-turi'

/**
 * A’zolar va yoshlar kengashlari hisoboti: dashboard, “Hisobot” sahifasi, Excel va yetakchi kabineti bir xil sonni ko‘rsatadi.
 * Hisobga faqat amaldagi guvohnoma egalari kiradi. Yoshlar kengashi tarkibi — yetakchi va uch turdagi koordinator.
 */
const muddatida = (t: string) => sql.raw(`${t}."cert_no" IS NOT NULL AND ${t}."cert_revoked_at" IS NULL AND (${t}."cert_valid_until" IS NULL OR ${t}."cert_valid_until" >= '${bugunSana()}')`)
const KOORD = sql.raw(`('fakultet', 'yonalish', 'fakyonalish')`)
const koord = (x: Record<string, unknown>): Koord => ({ place: String(x.place), post: String(x.post), direction: x.direction as string | null, faculty: x.faculty as string | null, unit: x.unit as string | null, kun: x.kun as string | null })

export type Hisobot = Awaited<ReturnType<typeof hisobot>>
export const hisobot = cache(async (davr: Davr | 14) => {
  const d = await drizzle()
  const bugun = bugunSana()
  const [nomlar, azo, off, ariza] = await Promise.all([
    kengashOttlari(),
    d.execute(sql`SELECT m."place", COALESCE(m."cert_issued_at", '') AS kun, count(*)::int AS n FROM "memberships" m WHERE ${amaldagiAzo('m')} GROUP BY 1, 2`),
    d.execute(sql`SELECT o."place", o."post"::text AS post, o."name", o."direction", o."faculty", o."unit", o."cert_issued_at" AS kun, o."kabinet_at" IS NOT NULL AS kabinet
      FROM "officers" o WHERE o."status"::text = 'qabul' AND (o."post"::text = 'yetakchi' OR o."post"::text IN ${KOORD}) AND ${muddatida('o')} ORDER BY o."cert_issued_at" DESC`),
    d.execute(sql`SELECT "place", count(*)::int AS n FROM "officers" WHERE "status"::text IN ('yangi', 'tavsiya') GROUP BY 1`),
  ])
  const kunBoshi = kunlik([], bugun, davr)[0].kun
  const bor = new Set(nomlar)
  const azoL = azo.rows.map((x) => ({ place: String(x.place), kun: String(x.kun), n: Number(x.n) }))
  const yetakchi = new Map<string, { ism: string; kabinet: boolean }>()
  const koordL: Koord[] = []
  for (const x of off.rows) {
    if (!bor.has(String(x.place))) continue
    if (x.post !== 'yetakchi') koordL.push(koord(x))
    else if (!yetakchi.has(String(x.place))) yetakchi.set(String(x.place), { ism: String(x.name), kabinet: x.kabinet === true })
  }
  const jam = (l: { n: number }[]) => l.reduce((s, x) => s + x.n, 0)
  const guruh = <T extends { place: string }>(l: T[]) => {
    const m = new Map<string, T[]>()
    for (const x of l) m.set(x.place, [...(m.get(x.place) ?? []), x])
    return m
  }
  const [azoG, koordG] = [guruh(azoL), guruh(koordL)]
  const arizaM = new Map(ariza.rows.map((x) => [String(x.place), Number(x.n)]))
  const l: OttQator[] = nomlar.map((ott) => {
    const a = azoG.get(ott) ?? []
    const t = tarkib(koordG.get(ott) ?? [])
    const y = yetakchi.get(ott)
    return { ott, yetakchi: y?.ism ?? '', kabinet: y?.kabinet ?? false, azo: jam(a), yangi: jam(a.filter((x) => x.kun >= kunBoshi)), kengash: koordSoni(t) + (y ? 1 : 0), ...t, ariza: arizaM.get(ott) ?? 0 }
  })
  const yig = (k: 'azo' | 'kengash' | 'yonalish' | 'fakultet' | 'fakyonalish' | 'fakultetlar' | 'ariza' | 'yangi') => l.reduce((s, x) => s + x[k], 0)
  return {
    davr,
    l,
    jami: {
      ott: l.length,
      yetakchi: yetakchi.size,
      kabinet: [...yetakchi.values()].filter((x) => x.kabinet).length,
      azo: jam(azoL),
      azoOtt: yig('azo'),
      bugun: jam(azoL.filter((x) => x.kun === bugun)),
      yangiOtt: yig('yangi'),
      kengash: yig('kengash'),
      yonalish: yig('yonalish'),
      fakultet: yig('fakultet'),
      fakyonalish: yig('fakyonalish'),
      fakultetlar: yig('fakultetlar'),
      ariza: yig('ariza'),
    },
    yonalishlar: yonalishlar(koordL),
    azoKun: kunlik(azoL, bugun, davr) as Kun[],
    koordKun: kunlik(koordL.map((x) => ({ kun: x.kun ?? '', n: 1 })), bugun, davr) as Kun[],
  }
})

/** Yetakchi kabineti uchun: faqat o‘z OTTsining koordinatorlari */
export async function kengashim(place: string): Promise<Koord[]> {
  const r = await (await drizzle()).execute(sql`SELECT o."place", o."post"::text AS post, o."direction", o."faculty", o."unit", o."cert_issued_at" AS kun FROM "officers" o
    WHERE o."place" = ${place} AND o."status"::text = 'qabul' AND o."post"::text IN ${KOORD} AND ${muddatida('o')}`)
  return r.rows.map(koord)
}
