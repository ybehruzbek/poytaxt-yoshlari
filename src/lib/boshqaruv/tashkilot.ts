import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { getOtts } from '@/lib/cms/biz'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi, kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { telefonKorinish } from '@/lib/telefon'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient } from './auth'
import { qamrov } from './qamrov'
import { kunOldin, qisqaVaqt } from './vaqt'

const AMALDA = (t: string) => sql.raw(`${t}."status"::text = 'qabul' AND ${t}."cert_no" IS NOT NULL AND ${t}."cert_revoked_at" IS NULL AND (${t}."cert_valid_until" IS NULL OR ${t}."cert_valid_until" >= '${bugunSana()}')`)

/** OTTlardagi talabalar soni (stat.edu.uz bo‘yicha kiritilgan). Kiritilmagani ro‘yxatda bo‘lmaydi */
export async function talabalarSoni(): Promise<Map<string, number>> {
  const r = await (await drizzle()).execute(sql`SELECT l."otm", o."students" FROM "otts" o JOIN "otts_locales" l ON l."_parent_id" = o."id" AND l."_locale" = 'uz' WHERE o."students" > 0`)
  return new Map(r.rows.map((x) => [String(x.otm), Number(x.students)]))
}

export type TashkilotQator = { ott: string; talaba: number | null; /** talaba a’zolarning talabalarga nisbati, foiz */ qamrov: number | null; yetakchi: string; azo: number; koord: number; ariza: number; yetakchiArizasi: boolean; murojaat: number; kech: number; holat: string; masul: string }
export type TashkilotTuri = 'hammasi' | 'yetakchisiz' | 'ariza'

/** Hamma OTT: yetakchisi, a’zolari, kutayotgan ariza va murojaatlari. Yetakchisi yo‘qlari a’zolari soni bo‘yicha birinchi turadi */
export async function tashkilotlar(o: { tur?: string; q?: string; tartib?: string }): Promise<{ l: TashkilotQator[]; /** hamma OTT birga */ umumiy: { talaba: number; azo: number; qamrov: number | null }; sonlar: Record<TashkilotTuri, number>; azoYetakchisiz: number }> {
  const db = await drizzle()
  const [nomlar, talaba, r, ish] = await Promise.all([
    kengashOttlari(),
    talabalarSoni(),
    db.execute(sql`SELECT p.place,
      (SELECT o."name" FROM "officers" o WHERE o."place" = p.place AND o."post"::text = 'yetakchi' AND ${AMALDA('o')} ORDER BY o."cert_issued_at" DESC LIMIT 1) AS yetakchi,
      (SELECT count(*) FROM "memberships" m WHERE m."place" = p.place AND m."status"::text <> 'rad' AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()}))::int AS azo,
      (SELECT count(*) FROM "memberships" m WHERE m."place" = p.place AND m."band"::text = 'talaba' AND m."status"::text <> 'rad' AND m."cert_no" IS NOT NULL AND m."cert_revoked_at" IS NULL AND (m."cert_valid_until" IS NULL OR m."cert_valid_until" >= ${bugunSana()}))::int AS talaba_azo,
      (SELECT count(*) FROM "officers" o WHERE o."place" = p.place AND o."post"::text NOT IN ('yetakchi', 'hududiy') AND ${AMALDA('o')})::int AS koord,
      (SELECT count(*) FROM "officers" o WHERE o."place" = p.place AND o."status"::text IN ('yangi', 'tavsiya'))::int AS ariza,
      EXISTS (SELECT 1 FROM "officers" o WHERE o."place" = p.place AND o."post"::text = 'yetakchi' AND o."status"::text = 'yangi') AS yariza,
      (SELECT count(*) FROM "appeals" a WHERE a."ijro_place" = p.place AND a."ijro"::text IN ('yetakchida', 'natija'))::int AS murojaat,
      (SELECT count(*) FROM "appeals" a WHERE a."ijro_place" = p.place AND a."ijro"::text = 'yetakchida' AND a."ijro_muddat" < ${bugunSana()})::int AS kech
      FROM (SELECT "place" FROM "memberships" WHERE "cert_no" IS NOT NULL UNION SELECT "place" FROM "officers") p`),
    getPayloadClient().then((p) => p.find({ collection: 'tashkilot-ishi', limit: 1000, depth: 0, pagination: false, overrideAccess: true })),
  ])
  const b = new Map(r.rows.map((x) => [String(x.place), x]))
  const i = new Map(ish.docs.map((x) => [x.place, x]))
  const hammasi: TashkilotQator[] = nomlar.map((ott) => {
    const x = b.get(ott)
    return { ott, talaba: talaba.get(ott) ?? null, qamrov: qamrov(Number(x?.talaba_azo ?? 0), talaba.get(ott)), yetakchi: x?.yetakchi ? String(x.yetakchi) : '', azo: Number(x?.azo ?? 0), koord: Number(x?.koord ?? 0), ariza: Number(x?.ariza ?? 0), yetakchiArizasi: x?.yariza === true, murojaat: Number(x?.murojaat ?? 0), kech: Number(x?.kech ?? 0), holat: i.get(ott)?.holat ?? '', masul: i.get(ott)?.masul ?? '' }
  })
  const q = (typeof o.q === 'string' ? o.q : '').trim().toLocaleLowerCase('uz').replace(/['‘’ʻʼ`´]/g, '')
  const mos = q ? hammasi.filter((x) => `${x.ott} ${x.yetakchi} ${x.masul}`.toLocaleLowerCase('uz').replace(/['‘’ʻʼ`´]/g, '').includes(q)) : hammasi
  const tur = (t: string, l: TashkilotQator[]) => (t === 'yetakchisiz' ? l.filter((x) => !x.yetakchi) : t === 'ariza' ? l.filter((x) => x.ariza > 0) : l)
  const sonli = nomlar.filter((n) => talaba.has(n))
  const jt = sonli.reduce((n, x) => n + talaba.get(x)!, 0)
  const ja = sonli.reduce((n, x) => n + Number(b.get(x)?.talaba_azo ?? 0), 0)
  return {
    umumiy: { talaba: jt, azo: ja, qamrov: qamrov(ja, jt) },
    l: tur(o.tur ?? '', mos).sort((x, y) => (o.tartib === 'foiz' ? (y.qamrov ?? -1) - (x.qamrov ?? -1) : 0) || y.azo - x.azo || x.ott.localeCompare(y.ott, 'uz')),
    sonlar: { hammasi: hammasi.length, yetakchisiz: tur('yetakchisiz', hammasi).length, ariza: tur('ariza', hammasi).length },
    azoYetakchisiz: tur('yetakchisiz', hammasi).reduce((n, x) => n + x.azo, 0),
  }
}

export type Kishi = { id: number; ism: string; izoh: string; href: string; belgi?: { t: string; tone: string } }
export async function tashkilot(ott: string) {
  if (!(await kengashOttlari()).includes(ott)) return null
  const payload = await getPayloadClient()
  const db = await drizzle()
  const o = { depth: 0, pagination: false, overrideAccess: true } as const
  const [talaba, y, sayt, koord, ariza, azo, oxirgi, murojaat, material, ish] = await Promise.all([
    talabalarSoni(),
    amaldagiYetakchi(ott),
    getOtts().then((l) => l.find((x) => x.otm === ott)?.leader ?? null),
    payload.find({ ...o, collection: 'officers', where: { and: [{ place: { equals: ott } }, { post: { not_equals: 'yetakchi' } }, { status: { equals: 'qabul' } }, { certRevokedAt: { exists: false } }, { certValidUntil: { greater_than_equal: bugunSana() } }] }, sort: 'unit', limit: 200 }),
    payload.find({ ...o, collection: 'officers', where: { and: [{ place: { equals: ott } }, { status: { in: ['yangi', 'tavsiya'] } }] }, sort: 'createdAt', limit: 100 }),
    db.execute(sql`SELECT count(*)::int AS jami, (count(*) FILTER (WHERE "cert_issued_at" LIKE ${bugunSana().slice(0, 7) + '-%'}))::int AS oy, (count(*) FILTER (WHERE "band"::text = 'talaba' AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})))::int AS talaba_azo, (count(*) FILTER (WHERE "level"::text <> 'azo'))::int AS yuqori FROM "memberships" WHERE "place" = ${ott} AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL AND "status"::text <> 'rad'`),
    payload.find({ ...o, collection: 'memberships', where: { and: [{ place: { equals: ott } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }] }, sort: '-createdAt', limit: 8 }),
    payload.find({ ...o, collection: 'appeals', where: { ijroPlace: { equals: ott } }, sort: '-ijroAt', limit: 10 }),
    db.execute(sql`SELECT "id", "title", "status"::text AS holat, "created_at" AS vaqt FROM "org_materials" WHERE "place" = ${ott} AND "status"::text NOT IN ('qoralama') ORDER BY "id" DESC LIMIT 6`),
    payload.find({ ...o, collection: 'tashkilot-ishi', where: { place: { equals: ott } }, limit: 1 }),
  ])
  const a = azo.rows[0]
  const rahbarHref = (id: number) => `/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${id}`
  return {
    ott,
    yetakchi: y && { id: y.id, ism: y.name, raqam: y.certNo ?? '', telefon: telefonKorinish(y.phone), pochta: y.email ?? '', muddat: nuqtali(y.certValidUntil), saylangan: nuqtali(y.appointedAt), surat: y.photo ? `/api/xodim/guvohnoma/rahbar/${y.id}/surat.webp` : null, kabinet: !!y.kabinetAt, suhbat: typeof y.tgChat === 'number' ? y.tgChat : null },
    saytda: sayt ? { ism: sayt.name, href: `/uz/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/${sayt.slug}/yoshlar-kengashi` } : null,
    talaba: talaba.get(ott) ?? null,
    qamrov: qamrov(Number(a.talaba_azo), talaba.get(ott)),
    talabaAzo: Number(a.talaba_azo),
    son: { azo: Number(a.jami), oy: Number(a.oy), yuqori: Number(a.yuqori), koord: koord.docs.length, ariza: ariza.docs.length },
    koord: koord.docs.map((d): Kishi => ({ id: d.id, ism: d.name, izoh: [lavozim(d.post).t, d.unit].filter(Boolean).join(': '), href: rahbarHref(d.id) })),
    ariza: ariza.docs.map((d): Kishi => ({ id: d.id, ism: d.name, izoh: [lavozim(d.post).t, d.unit].filter(Boolean).join(': '), href: rahbarHref(d.id), belgi: d.status === 'tavsiya' ? { t: 'OTT yetakchisida', tone: 'blue' } : d.leaderReview === 'ha' ? { t: 'Yetakchi tasdiqlagan', tone: 'green' } : { t: `${kunOldin(d.createdAt) || 'Bugun'}${kunOldin(d.createdAt) ? ' kundan beri' : ' kelgan'}`, tone: 'orange' } })),
    azolar: oxirgi.docs.map((d): Kishi => ({ id: d.id, ism: d.name, izoh: `${darajaNomi(d.level)}, ${d.certNo}`, href: `/boshqaruv/kiruvchi/azolik?holat=all&id=${d.id}` })),
    murojaat: murojaat.docs.map((d): Kishi => ({ id: d.id, ism: `№ ${d.id}, ${d.name}`, izoh: d.message.replace(/\s+/g, ' ').slice(0, 120), href: `/boshqaruv/kiruvchi/murojaatlar?holat=all&id=${d.id}`, belgi: d.ijro === 'yetakchida' ? ((d.ijroMuddat ?? '9') < bugunSana() ? { t: 'Muddati o‘tgan', tone: 'pink' } : { t: `Muddati ${nuqtali(d.ijroMuddat)}`, tone: 'yellow' }) : d.ijro === 'natija' ? { t: 'Qaror kutmoqda', tone: 'blue' } : { t: 'Yakunlangan', tone: 'green' } })),
    material: material.rows.map((d): Kishi => ({ id: Number(d.id), ism: String(d.title || 'Sarlavhasiz'), izoh: qisqaVaqt(new Date(String(d.vaqt))), href: `/boshqaruv/materiallar/${Number(d.id)}` })),
    ish: { holat: ish.docs[0]?.holat ?? '', masul: ish.docs[0]?.masul ?? '', izoh: ish.docs[0]?.izoh ?? '', kim: ish.docs[0]?.kim ?? '', vaqt: ish.docs[0] ? qisqaVaqt(ish.docs[0].updatedAt) : '' },
  }
}
export type Tashkilot = NonNullable<Awaited<ReturnType<typeof tashkilot>>>
