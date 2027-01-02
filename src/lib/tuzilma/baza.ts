import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { yangiToken, yangiTuzilmaRaqam } from '@/lib/guvohnoma/raqam'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { raqamEgasi } from '@/lib/kabinet/malumot'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaOchir, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle, faylYubor } from '@/lib/tgchat/yozish'
import type { StudentOrg } from '@/payload-types'

import { tuzilmaJpeg } from './chizish'
import { type Faollik, faollik } from './faollik'
import { joyi, toliqNomi } from './tur'

const TO = { overrideAccess: true, pagination: false } as const
export const idsi = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))
export const tuzilmaOl = async (id: number): Promise<StudentOrg | null> => (Number.isSafeInteger(id) && id > 0 ? (await db()).findByID({ collection: 'student-orgs', id, depth: 1, overrideAccess: true, disableErrors: true }) : null)

/** Tuzilma rahbari: ismi va tashkiloti amaldagi Ittifoq guvohnomasidan olinadi. Guvohnomasi bo‘lmasa — null */
export type Shaxs = { name: string; place: string }
export async function shaxsOl(chat: number): Promise<Shaxs | null> {
  const p = await db()
  const o = { where: { tgChat: { equals: chat } }, sort: '-certIssuedAt', limit: 20, depth: 0, ...TO } as const
  const [a, r, v] = await Promise.all([p.find({ collection: 'memberships', ...o }), p.find({ collection: 'officers', ...o }), p.find({ collection: 'volunteers', ...o })])
  const m = [...a.docs, ...r.docs, ...v.docs].find((x) => x.certNo && x.status !== 'rad' && x.lastName && x.firstName && guvohnomaHolati(x, bugunSana()) === 'haqiqiy')
  return m ? { name: [m.lastName, m.firstName, m.patronymic].filter(Boolean).join(' '), place: ('place' in m && m.place) || '' } : null
}

/** Nomlarni solishtirish uchun: katta-kichik harf, qo‘shtirnoq va tashkiliy shakl so‘zlari hisobga olinmaydi */
export const nomKaliti = (s: string) =>
  s.toLowerCase().replace(/[‘’ʼ'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\b(talabalar|klubi?|togaragi?|uyushmasi|assotsiatsiyasi|hamjamiyati|harakati|guruhi|jamoasi|jamiyati|kengashi|student|club|union)\b/g, ' ').replace(/\s+/g, '').trim()
export async function oxshashlar(o: Pick<StudentOrg, 'id' | 'kalit' | 'place'>): Promise<{ id: number; name: string; place: string; status: StudentOrg['status'] }[]> {
  if (!o.kalit || o.kalit.length < 3) return []
  const r = await (await drizzle()).execute(sql`SELECT "id", "name", COALESCE("place", '') AS place, "status"::text AS status FROM "student_orgs" WHERE "id" <> ${o.id} AND "status" NOT IN ('rad', 'bekor') AND "kalit" = ${o.kalit} ORDER BY "place" = ${o.place ?? ''} DESC LIMIT 5`)
  return r.rows.map((x) => ({ id: Number(x.id), name: String(x.name), place: String(x.place), status: x.status as StudentOrg['status'] }))
}

/** Ariza keyingi bosqichga: OTTning amaldagi yetakchisi bo‘lsa — unga, bo‘lmasa yoki qamrov kengroq bo‘lsa — Kengashga */
export async function keyingiBosqich(o: { scope: StudentOrg['scope']; place?: string | null }) {
  const y = o.scope === 'ott' && o.place ? await amaldagiYetakchi(o.place) : null
  return { status: y ? ('yetakchida' as const) : ('kengashda' as const), y }
}

/** Tuzilma guvohnomasi rahbarning Telegramiga boradi */
export async function tuzilmaYubor(id: number): Promise<void> {
  const o = await tuzilmaOl(id)
  const c = o && idsi(o.head) ? await (await db()).findByID({ collection: 'tg-chats', id: idsi(o.head)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!o?.certNo || o.status !== 'qabul' || !c || c.blocked || !botYoqilgan()) return
  try {
    const data = await navbatda(() => tuzilmaJpeg(o), 'karta')
    await faylYubor(c, { data, nom: `guvohnoma-${o.certNo}.jpg`, tur: 'image/jpeg', rasm: true, tugmalar: [{ text: 'Tuzilmam', url: `${SITE}/uz/kabinet/tuzilmam/t${o.id}` }] }, `Tabriklaymiz! Tuzilmangiz ro‘yxatdan o‘tkazildi.\nReyestr raqami: ${o.certNo}\n\nChop etiladigan nusxasi kabinetingizning “Tuzilmam” bo‘limida.`)
  } catch (e) {
    logError('tuzilma-guvohnoma', e)
  }
}

export type Natija = { ok: boolean; message: string; keyin?: () => Promise<unknown> }
const xato = (message: string): Natija => ({ ok: false, message })

/** Reyestrga kiritish va guvohnoma berish. Birma-bir bajariladi: ikki marta bosilsa ham bitta raqam chiqadi */
export const royxatgaOl = (id: number, kim: string): Promise<Natija> =>
  birmaBir(async () => {
    const o = await tuzilmaOl(id)
    if (!o || (o.status !== 'kengashda' && o.status !== 'yetakchida')) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const chat = idsi(o.head)
    if (!chat || !(await shaxsOl(chat))) return xato('Rahbarning amaldagi Ittifoq guvohnomasi yo‘q.')
    const p = await db()
    const certNo = await yangiTuzilmaRaqam(p, Number(bugunSana().slice(0, 4)))
    await p.update({ collection: 'student-orgs', id, data: { status: 'qabul', certNo, certIssuedAt: new Date().toISOString(), decidedBy: kim, decidedAt: new Date().toISOString(), reason: null }, overrideAccess: true })
    return { ok: true, message: `Ro‘yxatdan o‘tkazildi: ${certNo}. Guvohnoma rahbarning Telegramiga yuboriladi.`, keyin: () => tuzilmaYubor(id) }
  })

/** Rahbarni almashtirish: yangi rahbar Ittifoq guvohnomasi raqami bilan topiladi. Eski rahbardagi guvohnoma havolasi yopiladi */
export const rahbarQoy = (id: number, raqam: string): Promise<Natija> =>
  birmaBir(async () => {
    const o = await tuzilmaOl(id)
    if (!o || o.status !== 'qabul') return xato('Tuzilma ro‘yxatda emas.')
    const chat = await raqamEgasi(raqam.trim().toUpperCase())
    const s = chat ? await shaxsOl(chat) : null
    if (!chat || !s) return xato('Bunday raqamli amaldagi guvohnoma topilmadi yoki uning Telegrami ulanmagan.')
    const avval = idsi(o.head)
    if (avval === chat) return xato('Bu odam hozir ham shu tuzilma rahbari.')
    await (await db()).update({ collection: 'student-orgs', id, data: { head: chat, certToken: yangiToken(), headName: s.name, headSince: Number(bugunSana().slice(0, 4)), headPublic: false }, overrideAccess: true })
    return {
      ok: true,
      message: `Yangi rahbar: ${s.name}. Guvohnoma uning Telegramiga yuboriladi.`,
      keyin: async () => {
        if (avval && o.certNo) await guvohnomaOchir(avval, o.certNo)
        await tuzilmaYubor(id)
      },
    }
  })

/** Reyestrdan chiqarish: tuzilma sahifasi yopiladi, guvohnomasi bekor bo‘ladi */
export async function royxatdanChiqar(id: number, sabab: string, kim: string): Promise<Natija> {
  const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "status" = 'bekor', "reason" = ${sabab}, "decided_by" = ${kim}, "decided_at" = now(), "updated_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' RETURNING "id"`)
  if (!r.rows.length) return xato('Tuzilma ro‘yxatda emas.')
  const o = (await tuzilmaOl(id))!
  return {
    ok: true,
    message: 'Tuzilma ro‘yxatdan chiqarildi, guvohnomasi bekor bo‘ldi.',
    keyin: async () => {
      const bosh = idsi(o.head)
      if (!bosh) return
      if (o.certNo) await guvohnomaOchir(bosh, o.certNo)
      await xabarBer(bosh, `Tuzilmangiz reyestrdan chiqarildi: ${toliqNomi(o)}.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nSavolingiz bo‘lsa, shu yerga yozing.`)
    },
  }
}

/* ---------- O‘qish ---------- */
const QATOR = sql`o."id", o."status"::text AS status, o."name", o."kind", o."direction", o."scope"::text AS scope, COALESCE(o."place", '') AS place, o."logo_id", o."cert_no", o."head_name", o."created_at", o."size", o."founded", o."works", o."often", o."leader_view"`
export type TuzilmaQator = { id: number; status: StudentOrg['status']; name: string; toliq: string; kind: string; direction: string; scope: string; place: string; logo: boolean; certNo: string; rahbar: string; sana: string; size: number; founded: number; f: Faollik }
const qator = (x: Record<string, unknown>): TuzilmaQator => ({
  id: Number(x.id), status: x.status as StudentOrg['status'], name: String(x.name), toliq: toliqNomi({ name: String(x.name), kind: String(x.kind) }), kind: String(x.kind), direction: String(x.direction), scope: String(x.scope), place: String(x.place), logo: !!x.logo_id, certNo: String(x.cert_no ?? ''), rahbar: String(x.head_name), sana: new Date(String(x.created_at)).toISOString(), size: Number(x.size), founded: Number(x.founded),
  f: faollik({ works: x.works, size: Number(x.size), often: x.often as string | null, founded: Number(x.founded), scope: String(x.scope), leaderView: x.leader_view as string | null }, bugunSana()),
})
const ol = async (shart: ReturnType<typeof sql>, tartib = sql`o."created_at"`, cheg = 500) => (await (await drizzle()).execute(sql`SELECT ${QATOR} FROM "student_orgs" o WHERE ${shart} ORDER BY ${tartib} LIMIT ${cheg}`)).rows.map(qator)

/** Saytdagi ochiq reyestr */
export const reyestr = () => ol(sql`o."status" = 'qabul'`, sql`o."name"`, 5000)
export const ottTuzilmalari = (place: string) => ol(sql`o."place" = ${place} AND o."status" IN ('yetakchida', 'kengashda', 'tuzatish', 'qabul')`, sql`o."status" = 'yetakchida' DESC, o."created_at" DESC`)
export const hammaTuzilmalar = () => ol(sql`true`, sql`o."created_at"`, 5000)
export const rahbarligim = (chat: number) => ol(sql`o."head_id" = ${chat} AND o."status" <> 'bekor'`, sql`o."created_at" DESC`, 20)
export const raqamBoyicha = async (no: string): Promise<StudentOrg | null> => (/^T-\d{4}-\d{4,6}$/.test(no) ? ((await (await db()).find({ collection: 'student-orgs', where: { and: [{ certNo: { equals: no } }, { status: { equals: 'qabul' } }] }, limit: 1, depth: 1, ...TO })).docs[0] ?? null) : null)

/** QR kod bo‘yicha tuzilma guvohnomasi. Bekor bo‘lgani ham topiladi, holati aytiladi */
export async function kodBoyicha(kod: string): Promise<{ no: string; holat: 'haqiqiy' | 'bekor'; qator: [string, string][] } | null> {
  if (!/^[A-Z2-9]{12}$/.test(kod)) return null
  const o = (await (await db()).find({ collection: 'student-orgs', where: { certCode: { equals: kod } }, limit: 1, depth: 0, ...TO })).docs[0]
  return o?.certNo ? { no: o.certNo, holat: o.status === 'qabul' ? 'haqiqiy' : 'bekor', qator: [['Tuzilma', toliqNomi(o)], ['Faoliyat joyi', joyi(o)], ['Ro‘yxatga olingan sana', bugunSana(new Date(o.certIssuedAt!))]] } : null
}
