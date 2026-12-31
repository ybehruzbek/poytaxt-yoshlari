import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { type Daraja, DARAJALAR, darajaNomi } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { och, shifrla } from '@/lib/maxfiy'
import { SITE } from '@/lib/seo'
import { isJins } from '@/lib/shaxs'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Achievement, Anketalar, LevelRequest, Membership, Officer, Volunteer } from '@/payload-types'

import { type Javoblar, MAXFIY, ROZILIK_VERSIYA } from './maydonlar'
import { type Odam, ortiqchasiz, tozala } from './tekshiruv'

export const ANKETA_YOLI = '/kabinet/anketa'
export const anketaTugmasi = { text: 'Anketani to‘ldirish', url: `${SITE}/uz${ANKETA_YOLI}` }
const bog = (member: number, nima: string) => `anketa:${member}:${nima}`
const json = (s: string | null): Javoblar => {
  try {
    return tozala(JSON.parse(s ?? '{}'))
  } catch {
    return {}
  }
}

export async function anketaYoqilgan(): Promise<boolean> {
  return !!(await (await db()).findGlobal({ slug: 'anketa-sozlama', depth: 0, overrideAccess: true })).yoqilgan
}
export async function anketaOl(member: number): Promise<Anketalar | null> {
  return (await (await db()).find({ collection: 'anketalar', where: { member: { equals: member } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}
/** Shifrlangan qism; kalit almashgan yoki yozuv buzilgan bo‘lsa — null */
export function maxfiyOch(a: Pick<Anketalar, 'member' | 'maxfiy'>): Javoblar | null {
  if (!a.maxfiy) return {}
  const s = och(a.maxfiy, bog(a.member as number, 'maxfiy'))
  return s === null ? null : json(s)
}
export const otaRozilikOch = (a: Pick<Anketalar, 'member' | 'otaRozilik'>) => och(a.otaRozilik, bog(a.member as number, 'ota'))

const tartib = (d: unknown) => DARAJALAR.findIndex((x) => x.v === d)
/** Anketa shu bosqich uchun to‘liq topshirilganmi */
export const anketaYetarli = (a: Anketalar | null, d: Daraja) => !!a?.toliqAt && tartib(a.daraja) >= tartib(d)

/** Hozirgi javoblar: tugallanmagan qoralama, bo‘lmasa topshirilgan anketa */
function joriy(a: Anketalar): Javoblar {
  if (a.qoralama) return json(och(a.qoralama, bog(a.member as number, 'qoralama')))
  return { ...tozala(a.ochiq), ...(maxfiyOch(a) ?? {}) }
}

export const odamOl = (m: Membership): Odam => ({ birthDate: m.birthDate ?? '', gender: isJins(m.gender) ? m.gender : null, bugun: bugunSana() })

/** Boshqa arizalarida bor ma’lumot: odam qayta yozmaydi, tekshirib tasdiqlaydi */
export async function tayyorJavoblar(m: Membership): Promise<Javoblar> {
  const p = await db()
  const o = { limit: 20, depth: 0, pagination: false, overrideAccess: true, sort: '-createdAt' } as const
  const chat = typeof m.tgChat === 'number' ? m.tgChat : (m.tgChat?.id ?? 0)
  const [rahbar, vol, yutuq, ariza] = await Promise.all([
    chat ? p.find({ ...o, collection: 'officers', where: { tgChat: { equals: chat } } }).then((r) => r.docs as Officer[]) : [],
    chat ? p.find({ ...o, collection: 'volunteers', where: { tgChat: { equals: chat } } }).then((r) => r.docs as Volunteer[]) : [],
    chat ? p.find({ ...o, collection: 'achievements', where: { and: [{ chat: { equals: chat } }, { status: { not_equals: 'rad' } }] }, limit: 60 }).then((r) => r.docs as Achievement[]) : [],
    p.find({ ...o, collection: 'level-requests', where: { member: { equals: m.id } } }).then((r) => r.docs as LevelRequest[]),
  ])
  const r = rahbar.find((x) => x.faculty || x.major)
  const v = vol[0]
  const til = (nom: string) => {
    const d = yutuq.find((y) => y.kind === 'til' && y.title.startsWith(nom))?.level
    return !d ? undefined : d === 'Ona tili' ? 'Ona tilim' : /^A/.test(d) ? 'Boshlang‘ich' : /^B/.test(d) ? 'O‘rta' : 'Erkin'
  }
  const yutuqlar = yutuq.filter((y) => !['til', 'konikma', 'tajriba'].includes(y.kind))
  const konikma = yutuq.filter((y) => y.kind === 'konikma').map((y) => y.title)
  return tozala({
    fakultet: r?.faculty ?? undefined,
    yonalish: r?.major ?? undefined,
    kurs: r?.course ?? undefined,
    yonalishlar: (v?.dirs ?? '').split(/[,;]\s*/).filter(Boolean),
    konikma,
    rus: til('Rus tili'),
    ingliz: til('Ingliz tili'),
    yutuq: yutuqlar.map((y) => `${y.title}, ${y.year}-yil`).join('\n').slice(0, 1000),
    jamoat: [ariza[0]?.text, v?.about].filter(Boolean).join('\n\n').slice(0, 1000),
  })
}

export type AnketaHolati = {
  javoblar: Javoblar
  /** bazada turgan maxfiy maydonlar: qiymati brauzerga yuborilmaydi */
  saqlangan: string[]
  /** boshqa arizalardan tayyor to‘ldirilgan maydonlar */
  tayyor: string[]
  otaBor: boolean
}
export async function anketaHolati(m: Membership, a: Anketalar | null): Promise<AnketaHolati> {
  const j = a ? joriy(a) : {}
  const t = a?.toliqAt ? {} : await tayyorJavoblar(m)
  const javoblar: Javoblar = {}
  const tayyor: string[] = []
  for (const [k, v] of Object.entries(j)) if (!MAXFIY.has(k)) javoblar[k] = v
  // qoralamasi boshlanmagan bo‘lsagina tayyor javoblar qo‘yiladi: odam o‘chirgani qayta paydo bo‘lmasin
  if (!a?.qoralama)
    for (const [k, v] of Object.entries(t))
      if (javoblar[k] === undefined) {
        javoblar[k] = v
        tayyor.push(k)
      }
  return { javoblar, saqlangan: Object.keys(j).filter((k) => MAXFIY.has(k)), tayyor, otaBor: !!a?.otaRozilik }
}

/** Brauzerdan kelgan javoblar bazadagi bilan birlashadi: qayta yozilmagan maxfiy maydonning avvalgisi qoladi */
export function birlashtir(a: Anketalar | null, xom: unknown): Javoblar {
  const eski = a ? joriy(a) : {}
  return { ...Object.fromEntries(Object.entries(eski).filter(([k]) => MAXFIY.has(k))), ...tozala(xom) }
}

/** Yangi javoblardagi maxfiy qism topshirilganidan farq qiladimi */
export function maxfiyOzgardi(a: Pick<Anketalar, 'member' | 'maxfiy'>, j: Javoblar): boolean {
  const eski = maxfiyOch(a) ?? {}
  const yangi = ortiqchasiz(j)
  return [...MAXFIY].some((k) => JSON.stringify(eski[k] ?? null) !== JSON.stringify(yangi[k] ?? null))
}

/**
 * Topshirilgan anketaning qoralamasi: hujjat va yaqinlari haqidagi o‘zgarish faqat yaqinda kirilgan sessiyadan olinadi. Aks holda
 * topshirilgani qoladi: ochiq qolgan qurilmada yozib qo‘yilganini egasi keyin bilmasdan yuborib qo‘ymasin.
 */
export function qoralamaUchun(a: Pick<Anketalar, 'member' | 'maxfiy' | 'toliqAt'> | null, j: Javoblar, yangi: boolean): Javoblar {
  if (!a?.toliqAt || yangi) return j
  return { ...Object.fromEntries(Object.entries(j).filter(([k]) => !MAXFIY.has(k))), ...(maxfiyOch(a) ?? {}) }
}

export async function qoralamaSaqla(member: number, daraja: Daraja, j: Javoblar): Promise<void> {
  const q = shifrla(JSON.stringify(j), bog(member, 'qoralama'))
  await (await drizzle()).execute(sql`INSERT INTO "anketalar" ("member_id", "daraja", "qoralama", "updated_at", "created_at") VALUES (${member}, ${daraja}, ${q}, now(), now())
    ON CONFLICT ("member_id") DO UPDATE SET "qoralama" = EXCLUDED."qoralama", "updated_at" = now()`)
}

export async function anketaYoz(member: number, daraja: Daraja, xom: Javoblar, ota?: string): Promise<void> {
  const j = ortiqchasiz(xom)
  const [ochiq, yopiq] = [false, true].map((x) => Object.fromEntries(Object.entries(j).filter(([k]) => MAXFIY.has(k) === x)))
  const s = shifrla(JSON.stringify(yopiq), bog(member, 'maxfiy'))
  const o = ota ? shifrla(ota, bog(member, 'ota')) : null
  await (await drizzle()).execute(sql`INSERT INTO "anketalar" ("member_id", "daraja", "ochiq", "maxfiy", "ota_rozilik", "rozilik", "toliq_at", "updated_at", "created_at")
      VALUES (${member}, ${daraja}, ${JSON.stringify(ochiq)}::jsonb, ${s}, ${o}, ${ROZILIK_VERSIYA}, now(), now(), now())
    ON CONFLICT ("member_id") DO UPDATE SET "daraja" = EXCLUDED."daraja", "ochiq" = EXCLUDED."ochiq", "maxfiy" = EXCLUDED."maxfiy", "ota_rozilik" = COALESCE(EXCLUDED."ota_rozilik", "anketalar"."ota_rozilik"),
      "rozilik" = EXCLUDED."rozilik", "toliq_at" = now(), "sorov_at" = NULL, "qoralama" = NULL, "updated_at" = now()`)
}

export const anketaOchir = async (member: number) => void (await (await db()).delete({ collection: 'anketalar', where: { member: { equals: member } }, overrideAccess: true }))

/** A’zodan anketani to‘ldirish yoki yangilash so‘raladi */
export async function anketaSorov(member: number, daraja: Daraja, matn: string): Promise<boolean> {
  const m = await (await db()).findByID({ collection: 'memberships', id: member, depth: 0, overrideAccess: true, disableErrors: true })
  await (await drizzle()).execute(sql`INSERT INTO "anketalar" ("member_id", "daraja", "sorov_at", "updated_at", "created_at") VALUES (${member}, ${daraja}, now(), now(), now())
    ON CONFLICT ("member_id") DO UPDATE SET "sorov_at" = now(), "updated_at" = now()`)
  if (typeof m?.tgChat !== 'number') return false
  await xabarBer(m.tgChat, matn, [anketaTugmasi])
  return true
}
export const SOROV_MATNI = {
  yangi: (d: Daraja) => `Tabriklaymiz! “${darajaNomi(d)}” bosqichiga arizangiz ma’qullandi.\n\nGuvohnomani olish uchun anketani to‘ldiring. Bizda bor ma’lumotlaringiz tayyor turibdi, yozganlaringiz esa saqlanib boradi. Pasport yoki ID-kartangiz yoningizda bo‘lsin.`,
  bor: 'Sizdan shaxsiy anketani to‘ldirishingizni so‘raymiz. U tadbir, safar, grant va mukofotlarga tavsiya etish uchun kerak.\n\nBizda bor ma’lumotlaringiz tayyor turibdi, yozganlaringiz esa saqlanib boradi.',
  yangilash: 'Anketangizdagi ma’lumotlarni tekshirib, o‘zgarganini yangilashingizni so‘raymiz.',
  eslatma: 'Anketangiz hali tugallanmagan. Yozganlaringiz saqlangan, qolgan joyidan davom ettirishingiz mumkin.',
}

/**
 * Har soatda: guvohnomasi 30 kundan beri bekor qilingan a’zoning anketasi butunlay o‘chiriladi; anketasi uch kundan beri
 * tugallanmaganga bir marta eslatiladi (09:00–20:00).
 */
export async function anketaTartibi(soat: number): Promise<void> {
  try {
    const d = await drizzle()
    await d.execute(sql`DELETE FROM "anketalar" a USING "memberships" m WHERE m."id" = a."member_id" AND (m."cert_revoked_at" < now() - interval '30 days' OR (m."status"::text = 'rad' AND m."updated_at" < now() - interval '30 days'))`)
    if (soat < 9 || soat > 20) return
    const r = await d.execute(sql`SELECT a."member_id" AS id, m."tg_chat_id" AS chat, a."sorov_at" AS vaqt FROM "anketalar" a JOIN "memberships" m ON m."id" = a."member_id"
      WHERE a."sorov_at" < now() - interval '3 days' AND a."sorov_at" > now() - interval '30 days' AND m."tg_chat_id" IS NOT NULL AND m."cert_revoked_at" IS NULL LIMIT 50`)
    for (const x of r.rows as { id: number; chat: number; vaqt: string | Date }[]) {
      const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`anketa-eslat:${x.id}:${new Date(x.vaqt).toISOString().slice(0, 10)}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
      if (band.rows.length) await xabarBer(Number(x.chat), SOROV_MATNI.eslatma, [anketaTugmasi])
    }
  } catch (e) {
    logError('anketa-tartibi', e)
  }
}
