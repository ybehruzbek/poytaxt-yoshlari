import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { azoByChat } from '@/lib/yetakchi/azolar'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { drizzle } from '@/lib/tgchat/yozish'
import { mavzuNomi } from '@/lib/yetakchi/suhbat'
import { qadamlar } from '@/lib/yetakchi/ijro'
import { type Ijro, isNatija, NATIJA, type Qadam } from '@/lib/yetakchi/ijro-matn'
import type { Appeal } from '@/payload-types'

import { getPayloadClient } from './auth'

/** Kabinetga ulangan amaldagi yetakchisi bor OTTlar: murojaat faqat shularga yo‘naltiriladi */
export async function yetakchiliOttlar(): Promise<{ ott: string; yetakchi: string }[]> {
  const r = await (await drizzle()).execute(sql`SELECT DISTINCT ON ("place") "place", "name" FROM "officers" WHERE "post" = 'yetakchi' AND "status" = 'qabul' AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL
    AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()}) AND "tg_chat_id" IS NOT NULL ORDER BY "place", "cert_issued_at" DESC`)
  const bor = new Set(await kengashOttlari())
  return r.rows.map((x) => ({ ott: String(x.place), yetakchi: String(x.name) })).filter((x) => bor.has(x.ott))
}

export type IjroBlokM = { holat: Ijro | null; place: string; muddat: string; kech: boolean; natija: string; qadamlar: Qadam[]; ottlar: { ott: string; yetakchi: string }[]; taklif: string; shikoyat: boolean; /** bot suhbatlaridagi tayyor javoblar shu yerda ham ishlatiladi */ tayyor: string[]; fayl: boolean; telegram: boolean; yopiq: boolean; sukutMuddat: string }
export async function ijroMalumoti(a: Appeal): Promise<IjroBlokM> {
  const chat = a.tgChat && typeof a.tgChat === 'object' ? a.tgChat.id : (a.tgChat ?? null)
  const [q, ottlar, azo, tayyor] = await Promise.all([
    qadamlar(a.id),
    yetakchiliOttlar(),
    chat ? azoByChat(chat) : null,
    getPayloadClient().then((p) => p.find({ collection: 'tg-replies', sort: 'id', limit: 50, depth: 0, pagination: false, overrideAccess: true })),
  ])
  return {
    holat: a.ijro ?? null,
    place: a.ijroPlace ?? '',
    muddat: a.ijroMuddat ?? '',
    kech: a.ijro === 'yetakchida' && (a.ijroMuddat ?? '9') < bugunSana(),
    natija: isNatija(a.ijroNatija) ? NATIJA[a.ijroNatija] : '',
    qadamlar: q,
    ottlar,
    taklif: azo && ottlar.some((x) => x.ott === azo.place) ? azo.place : '',
    shikoyat: a.type === 'shikoyat',
    tayyor: tayyor.docs.map((d) => d.text),
    fayl: !!a.file,
    telegram: !!chat,
    yopiq: a.status === 'yopildi',
    sukutMuddat: new Date(Date.parse(bugunSana()) + 10 * 86400_000).toISOString().slice(0, 10), // qonunda umumiy muddat 15 kun: 5 kuni Kengash ko‘rigiga qoladi
  }
}

export type IjroSatr = { id: number; tur: 'kengash' | 'azo'; ism: string; mavzu: string; ott: string; holat: string; muddat: string; kech: boolean; natija: string; sana: string }
export const IJRO_BOLIM = { yetakchida: 'Yetakchida', natija: 'Qaror kutmoqda', kech: 'Muddati o‘tgan', qabul: 'Yakunlangan', azo: 'Yetakchiga yozilgan' } as const
export type IjroBolimi = keyof typeof IJRO_BOLIM
/** “Murojaatlar ijrosi”: yo‘naltirilganlar va a’zolar yetakchisiga botda yozgan murojaatlar natijasi */
export async function ijroRoyxati(b: IjroBolimi): Promise<{ l: IjroSatr[]; sonlar: Record<IjroBolimi, number>; ottlar: { ott: string; ishda: number; kech: number; tugagan: number; kun: number | null }[] }> {
  const d = await drizzle()
  const bugun = bugunSana()
  const kech = sql`"ijro" = 'yetakchida' AND "ijro_muddat" < ${bugun}`
  const shart = b === 'kech' ? kech : b === 'yetakchida' ? sql`"ijro" = 'yetakchida'` : b === 'natija' ? sql`"ijro" = 'natija'` : sql`"ijro" = 'qabul'`
  const [son, l, ottlar] = await Promise.all([
    d.execute(sql`SELECT count(*) FILTER (WHERE "ijro" = 'yetakchida') y, count(*) FILTER (WHERE "ijro" = 'natija') n, count(*) FILTER (WHERE ${kech}) k, count(*) FILTER (WHERE "ijro" = 'qabul') q, (SELECT count(*) FROM "leader_threads" WHERE "kind" = 'murojaat') a FROM "appeals"`),
    b === 'azo'
      ? d.execute(sql`SELECT "id", "name", "topic"::text AS mavzu, "place", "status"::text AS holat, "result" AS natija, "created_at" AS sana FROM "leader_threads" WHERE "kind" = 'murojaat' ORDER BY "created_at" DESC LIMIT 300`)
      : d.execute(sql`SELECT a."id", a."name", a."type"::text AS mavzu, a."ijro_place" AS place, a."ijro"::text AS holat, a."ijro_muddat" AS muddat, a."created_at" AS sana,
          (SELECT s."text" FROM "appeal_steps" s WHERE s."appeal_id" = a."id" AND s."kind" = 'natija' ORDER BY s."id" DESC LIMIT 1) AS natija FROM "appeals" a WHERE ${shart} ORDER BY a."ijro_muddat", a."id" LIMIT 300`),
    d.execute(sql`SELECT "ijro_place" AS ott, count(*) FILTER (WHERE "ijro" <> 'qabul') ishda, count(*) FILTER (WHERE ${kech}) kech, count(*) FILTER (WHERE "ijro" = 'qabul') tugagan,
      round(avg(extract(epoch from "ijro_at" - (SELECT min(s."created_at") FROM "appeal_steps" s WHERE s."appeal_id" = "appeals"."id" AND s."kind" = 'yonaltirildi')) / 86400) FILTER (WHERE "ijro" = 'qabul'), 1) kun
      FROM "appeals" WHERE "ijro" IS NOT NULL GROUP BY 1 ORDER BY 3 DESC, 2 DESC LIMIT 200`),
  ])
  const HOLAT: Record<string, string> = { yangi: 'Javob kutmoqda', jarayonda: 'Ko‘rib chiqilmoqda', kengashda: 'Kengashga uzatilgan', yopildi: 'Yopilgan', yetakchida: 'Ishlanmoqda', natija: 'Natija yuborilgan', qabul: 'Yakunlangan' }
  const s = son.rows[0]
  return {
    l: l.rows.map((x) => ({ id: Number(x.id), tur: b === 'azo' ? 'azo' : 'kengash', ism: String(x.name), mavzu: mavzuNomi(x.mavzu), ott: String(x.place ?? ''), holat: HOLAT[String(x.holat)] ?? '', muddat: x.muddat ? nuqtali(String(x.muddat)) : '', kech: x.holat === 'yetakchida' && String(x.muddat ?? '9') < bugun, natija: String(x.natija ?? ''), sana: nuqtali(bugunSana(new Date(x.sana as string))) })),
    sonlar: { yetakchida: Number(s.y), natija: Number(s.n), kech: Number(s.k), qabul: Number(s.q), azo: Number(s.a) },
    ottlar: ottlar.rows.map((x) => ({ ott: String(x.ott), ishda: Number(x.ishda), kech: Number(x.kech), tugagan: Number(x.tugagan), kun: x.kun === null ? null : Number(x.kun) })),
  }
}
