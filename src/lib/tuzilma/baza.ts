import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { yangiKod, yangiToken, yangiTuzilmaRaqam } from '@/lib/guvohnoma/raqam'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaOchir, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle, faylYubor } from '@/lib/tgchat/yozish'
import type { MembershipPhoto, StudentOrg, StudentOrgMember } from '@/payload-types'

import { kartaJpeg, type KartaEgasi, tuzilmaJpeg } from './chizish'
import { joyi, toliqNomi } from './tur'

const TO = { overrideAccess: true, pagination: false } as const
export const idsi = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))
export const tuzilmaOl = async (id: number): Promise<StudentOrg | null> => (Number.isSafeInteger(id) && id > 0 ? (await db()).findByID({ collection: 'student-orgs', id, depth: 1, overrideAccess: true, disableErrors: true }) : null)
export const azoOl = async (id: number): Promise<StudentOrgMember | null> => (Number.isSafeInteger(id) && id > 0 ? (await db()).findByID({ collection: 'student-org-members', id, depth: 0, overrideAccess: true, disableErrors: true }) : null)

/** Tuzilma ishida qatnashadigan odam: ismi, tashkiloti va surati amaldagi guvohnomasidan olinadi. Guvohnomasi bo‘lmasa — null */
export type Shaxs = { lastName: string; firstName: string; patronymic: string; name: string; place: string; surat: string | null }
export async function shaxsOl(chat: number): Promise<Shaxs | null> {
  const p = await db()
  const o = { where: { tgChat: { equals: chat } }, sort: '-certIssuedAt', limit: 20, depth: 1, ...TO } as const
  const [a, r, v] = await Promise.all([p.find({ collection: 'memberships', ...o }), p.find({ collection: 'officers', ...o }), p.find({ collection: 'volunteers', ...o })])
  const amalda = [...a.docs, ...r.docs, ...v.docs].filter((m) => m.certNo && m.status !== 'rad' && guvohnomaHolati(m, bugunSana()) === 'haqiqiy')
  const m = amalda[0]
  if (!m?.lastName || !m.firstName) return null
  const surat = amalda.map((x) => x.photo).find((x): x is MembershipPhoto => !!x && typeof x === 'object')
  return { lastName: m.lastName, firstName: m.firstName, patronymic: m.patronymic ?? '', name: m.name ?? '', place: ('place' in m && m.place) || '', surat: surat?.filename ?? null }
}

/** Karta egasining Ittifoq guvohnomasi amalda bo‘lmasa, tuzilmadagi kartasi ham, rahbarlik huquqi ham ishlamaydi: har so‘rovda qayta tekshiriladi */
export const egasiAmalda = async (chat: StudentOrgMember['chat']): Promise<boolean> => !!idsi(chat) && !!(await shaxsOl(idsi(chat)!))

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

const birYil = (s: string) => `${Number(s.slice(0, 4)) + 1}${s.slice(4) === '-02-29' ? '-02-28' : s.slice(4)}`

const chatOl = async (id: number | null) => (id ? (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null)
export const kartaEgasi = async (m: StudentOrgMember, o: StudentOrg): Promise<KartaEgasi> => ({ m, o, surat: m.chat ? ((await shaxsOl(idsi(m.chat)!))?.surat ?? null) : null })

/** Tuzilma guvohnomasi rahbarning Telegramiga boradi */
export async function tuzilmaYubor(id: number): Promise<void> {
  const o = await tuzilmaOl(id)
  const c = o && (await chatOl(idsi(o.head)))
  if (!o?.certNo || o.status !== 'qabul' || !c || c.blocked || !botYoqilgan()) return
  try {
    const data = await navbatda(() => tuzilmaJpeg(o), 'karta')
    await faylYubor(c, { data, nom: `guvohnoma-${o.certNo}.jpg`, tur: 'image/jpeg', rasm: true, tugmalar: [{ text: 'Tuzilmam', url: `${SITE}/uz/kabinet/tuzilmam/t${o.id}` }] }, `Tabriklaymiz! Tuzilmangiz ro‘yxatdan o‘tkazildi.\nReyestr raqami: ${o.certNo}\n\nChop etiladigan nusxasi va a’zolar ro‘yxati kabinetingizning “Tuzilmam” bo‘limida.`)
  } catch (e) {
    logError('tuzilma-guvohnoma', e)
  }
}
export async function kartaYubor(id: number): Promise<void> {
  const m = await azoOl(id)
  const o = m && (await tuzilmaOl(idsi(m.org)!))
  const c = m && (await chatOl(idsi(m.chat)))
  if (!o || !m.certNo || m.status !== 'qabul' || !c || c.blocked || !botYoqilgan()) return
  try {
    const e = await kartaEgasi(m, o)
    await faylYubor(c, { data: await navbatda(() => kartaJpeg(e), 'karta'), nom: `guvohnoma-${m.certNo}.jpg`, tur: 'image/jpeg', rasm: true, tugmalar: [{ text: 'Tuzilmam', url: `${SITE}/uz/kabinet/tuzilmam` }] }, `${m.role === 'rahbar' ? 'Tuzilma rahbari guvohnomangiz tayyor.' : 'Tuzilma a’zoligiga qabul qilindingiz, guvohnomangiz tayyor.'}\nGuvohnoma raqami: ${m.certNo}`)
  } catch (e) {
    logError('tuzilma-karta', e)
  }
}

/** Yangi karta: raqam, tekshiruv kodi va shaxsiy kalit. Rahbarniki bir yilga beriladi, a’zoniki tuzilmada turguncha amal qiladi */
async function kartaMaydonlari(role: 'azo' | 'rahbar') {
  const bugun = bugunSana()
  return { role, status: 'qabul' as const, reason: null, decidedAt: new Date().toISOString(), certNo: await yangiTuzilmaRaqam(await db(), role, Number(bugun.slice(0, 4))), certIssuedAt: new Date().toISOString(), certValidUntil: role === 'rahbar' ? birYil(bugun) : null, certToken: yangiToken(), certCode: yangiKod() }
}

export type Natija = { ok: boolean; message: string; keyin?: () => Promise<unknown> }
const xato = (message: string): Natija => ({ ok: false, message })

/** Reyestrga kiritish: tuzilma va rahbar guvohnomasi birga beriladi. Birma-bir bajariladi: ikki marta bosilsa ham bitta raqam chiqadi */
export const royxatgaOl = (id: number, kim: string): Promise<Natija> =>
  birmaBir(async () => {
    const o = await tuzilmaOl(id)
    if (!o || (o.status !== 'kengashda' && o.status !== 'yetakchida')) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const chat = idsi(o.head)
    const s = chat ? await shaxsOl(chat) : null
    if (!chat || !s) return xato('Rahbarning amaldagi guvohnomasi yo‘q: avval u Ittifoq a’zosi bo‘lishi kerak.')
    const p = await db()
    const certNo = await yangiTuzilmaRaqam(p, 'tuzilma', Number(bugunSana().slice(0, 4)))
    await p.update({ collection: 'student-orgs', id, data: { status: 'qabul', certNo, certIssuedAt: new Date().toISOString(), decidedBy: kim, decidedAt: new Date().toISOString(), reason: null }, overrideAccess: true })
    const m = await rahbarYoz(o, chat, s)
    return { ok: true, message: `Ro‘yxatdan o‘tkazildi: ${certNo}. Guvohnomalar rahbarning Telegramiga yuboriladi.`, keyin: async () => (await tuzilmaYubor(id), await kartaYubor(m)) }
  })

async function rahbarYoz(o: StudentOrg, chat: number, s: Shaxs): Promise<number> {
  const p = await db()
  const key = `${o.id}:${chat}`
  const bor = (await p.find({ collection: 'student-org-members', where: { key: { equals: key } }, limit: 1, depth: 0, ...TO })).docs[0]
  const data = { ...(await kartaMaydonlari('rahbar')), lastName: s.lastName, firstName: s.firstName, patronymic: s.patronymic || null, place: s.place || null }
  return bor ? (await p.update({ collection: 'student-org-members', id: bor.id, data, overrideAccess: true })).id : (await p.create({ collection: 'student-org-members', data: { org: o.id, chat, key, ...data }, overrideAccess: true })).id
}

/** Rahbarni almashtirish yoki shu rahbarning guvohnomasini yangi muddatga yangilash. Avvalgi rahbar a’zo bo‘lib qoladi va a’zolik guvohnomasini oladi */
export const rahbarQoy = (id: number, azo: number): Promise<Natija> =>
  birmaBir(async () => {
    const [o, m] = await Promise.all([tuzilmaOl(id), azoOl(azo)])
    if (!o || o.status !== 'qabul') return xato('Tuzilma ro‘yxatda emas.')
    const chat = m && idsi(m.chat)
    if (!m || !chat || idsi(m.org) !== id || m.status !== 'qabul') return xato('Yangi rahbar shu tuzilmaning amaldagi a’zosi bo‘lsin.')
    const s = await shaxsOl(chat)
    if (!s) return xato('Bu odamning amaldagi a’zolik guvohnomasi yo‘q.')
    const p = await db()
    const keyin: (() => Promise<unknown>)[] = []
    const eski = (await p.find({ collection: 'student-org-members', where: { and: [{ org: { equals: id } }, { role: { equals: 'rahbar' } }, { status: { equals: 'qabul' } }] }, limit: 5, depth: 0, ...TO })).docs
    for (const e of [...eski.filter((x) => x.id !== m.id), m]) if (e.certNo && idsi(e.chat)) keyin.push(() => guvohnomaOchir(idsi(e.chat)!, e.certNo!))
    for (const e of eski.filter((x) => x.id !== m.id)) {
      await p.update({ collection: 'student-org-members', id: e.id, data: await kartaMaydonlari('azo'), overrideAccess: true })
      keyin.push(() => kartaYubor(e.id))
    }
    const yangi = await rahbarYoz(o, chat, s)
    const almashdi = idsi(o.head) !== chat
    if (almashdi) await p.update({ collection: 'student-orgs', id, data: { head: chat, certToken: yangiToken(), headName: s.name, headSince: Number(bugunSana().slice(0, 4)), headPublic: false }, overrideAccess: true })
    keyin.push(() => kartaYubor(yangi))
    if (almashdi) {
      // tuzilma guvohnomasi yangi rahbarga o‘tadi: avvalgisining suhbatidagi nusxa olib tashlanadi, eski havola yopildi
      const avval = idsi(o.head)
      if (avval && o.certNo) keyin.push(() => guvohnomaOchir(avval, o.certNo!))
      keyin.push(() => tuzilmaYubor(id))
    }
    return { ok: true, message: almashdi ? `Yangi rahbar: ${s.name}. Guvohnomasi Telegramiga yuboriladi.` : 'Rahbar guvohnomasi bir yilga yangilandi.', keyin: async () => { for (const f of keyin) await f() } }
  })

export const azoQabul = (o: StudentOrg, id: number): Promise<Natija> =>
  birmaBir(async () => {
    const m = await azoOl(id)
    if (!m || idsi(m.org) !== o.id || m.status !== 'yangi') return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const s = m.chat ? await shaxsOl(idsi(m.chat)!) : null
    if (!s) return xato('Arizachining amaldagi Ittifoq guvohnomasi yo‘q.')
    await (await db()).update({ collection: 'student-org-members', id, data: { ...(await kartaMaydonlari('azo')), lastName: s.lastName, firstName: s.firstName, patronymic: s.patronymic || null, place: s.place || null }, overrideAccess: true })
    return { ok: true, message: 'Qabul qilindi, a’zolik guvohnomasi Telegramiga yuboriladi.', keyin: () => kartaYubor(id) }
  })

/** A’zolikni tugatish: rad etish, chiqarish yoki o‘zi chiqishi. Guvohnomasi bekor bo‘ladi, xabar botdan keyin boradi */
export async function azoYop(m: StudentOrgMember, status: 'rad' | 'chiqdi', sabab: string): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "student_org_members" SET "status" = ${status}::"enum_student_org_members_status", "reason" = ${sabab || null}, "decided_at" = now(), "updated_at" = now()
    WHERE "id" = ${m.id} AND "role" = 'azo' AND "status" = ${status === 'rad' ? sql`'yangi'` : sql`'qabul'`} RETURNING "id"`)
  return r.rows.length > 0
}

/** Reyestrdan chiqarish: tuzilma sahifasi yopiladi, hamma guvohnomalari bekor bo‘ladi */
export async function royxatdanChiqar(id: number, sabab: string, kim: string): Promise<Natija> {
  const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "status" = 'bekor', "reason" = ${sabab}, "decided_by" = ${kim}, "decided_at" = now(), "updated_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' RETURNING "id"`)
  if (!r.rows.length) return xato('Tuzilma ro‘yxatda emas.')
  const o = (await tuzilmaOl(id))!
  const l = (await (await db()).find({ collection: 'student-org-members', where: { and: [{ org: { equals: id } }, { status: { equals: 'qabul' } }] }, limit: 5000, depth: 0, ...TO })).docs
  return {
    ok: true,
    message: 'Tuzilma ro‘yxatdan chiqarildi, guvohnomalari bekor bo‘ldi.',
    keyin: async () => {
      const bosh = idsi(o.head)
      if (bosh) {
        if (o.certNo) await guvohnomaOchir(bosh, o.certNo)
        await xabarBer(bosh, `Tuzilmangiz reyestrdan chiqarildi: ${toliqNomi(o)}.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nSavolingiz bo‘lsa, shu yerga yozing.`)
      }
      for (const m of l) if (m.certNo && m.chat) await guvohnomaOchir(idsi(m.chat)!, m.certNo)
    },
  }
}

/* ---------- O‘qish ---------- */
const QATOR = sql`o."id", o."status"::text AS status, o."name", o."kind", o."direction", o."scope"::text AS scope, COALESCE(o."place", '') AS place, o."logo_id", o."cert_no", o."head_name", o."open", o."goal", o."created_at", (SELECT count(*) FROM "student_org_members" m WHERE m."org_id" = o."id" AND m."status" = 'qabul') AS azo, (SELECT count(*) FROM "student_org_members" m WHERE m."org_id" = o."id" AND m."status" = 'yangi') AS yangi`
export type TuzilmaQator = { id: number; status: StudentOrg['status']; name: string; toliq: string; kind: string; direction: string; scope: string; place: string; logo: boolean; certNo: string; rahbar: string; open: boolean; goal: string; sana: string; azo: number; yangi: number }
const qator = (x: Record<string, unknown>): TuzilmaQator => ({ id: Number(x.id), status: x.status as StudentOrg['status'], name: String(x.name), toliq: toliqNomi({ name: String(x.name), kind: String(x.kind) }), kind: String(x.kind), direction: String(x.direction), scope: String(x.scope), place: String(x.place), logo: !!x.logo_id, certNo: String(x.cert_no ?? ''), rahbar: String(x.head_name), open: !!x.open, goal: String(x.goal), sana: new Date(String(x.created_at)).toISOString(), azo: Number(x.azo), yangi: Number(x.yangi) })
const ol = async (shart: ReturnType<typeof sql>, tartib = sql`o."created_at"`, cheg = 500) => (await (await drizzle()).execute(sql`SELECT ${QATOR} FROM "student_orgs" o WHERE ${shart} ORDER BY ${tartib} LIMIT ${cheg}`)).rows.map(qator)

/** Saytdagi ochiq reyestr */
export const reyestr = () => ol(sql`o."status" = 'qabul'`, sql`o."name"`, 2000)
export const ottTuzilmalari = (place: string) => ol(sql`o."place" = ${place} AND o."status" IN ('yetakchida', 'kengashda', 'tuzatish', 'qabul')`, sql`o."status" = 'yetakchida' DESC, o."created_at" DESC`)
export const paneldagi = (status: StudentOrg['status'][]) => ol(sql`o."status"::text IN (${sql.join(status.map((s) => sql`${s}`), sql`, `)})`, status.includes('qabul') ? sql`o."cert_no" DESC` : sql`o."created_at"`, 1000)
export const rahbarligim = (chat: number) => ol(sql`o."head_id" = ${chat} AND o."status" <> 'bekor'`, sql`o."created_at" DESC`, 20)
export const raqamBoyicha = async (no: string): Promise<StudentOrg | null> => (/^T-\d{4}-\d{4,6}$/.test(no) ? ((await (await db()).find({ collection: 'student-orgs', where: { and: [{ certNo: { equals: no } }, { status: { equals: 'qabul' } }] }, limit: 1, depth: 1, ...TO })).docs[0] ?? null) : null)
export const azolarim = async (org: number, status: StudentOrgMember['status'][] = ['yangi', 'qabul']) => (await (await db()).find({ collection: 'student-org-members', where: { and: [{ org: { equals: org } }, { status: { in: status } }] }, sort: 'lastName', limit: 2000, depth: 0, ...TO })).docs
export const azoligim = async (chat: number) => (await (await db()).find({ collection: 'student-org-members', where: { and: [{ chat: { equals: chat } }, { status: { in: ['yangi', 'qabul', 'rad'] } }] }, sort: '-createdAt', limit: 50, depth: 2, ...TO })).docs.filter((m) => m.org && typeof m.org === 'object' && m.org.status === 'qabul')

/** QR kod: tuzilma yoki karta. Bekor bo‘lgani ham topiladi, holati aytiladi */
export async function kodBoyicha(kod: string): Promise<{ no: string; holat: 'haqiqiy' | 'bekor' | 'muddati'; qator: [string, string][] } | null> {
  if (!/^[A-Z2-9]{12}$/.test(kod)) return null
  const p = await db()
  const o = (await p.find({ collection: 'student-orgs', where: { certCode: { equals: kod } }, limit: 1, depth: 0, ...TO })).docs[0]
  if (o) return o.certNo ? { no: o.certNo, holat: o.status === 'qabul' ? 'haqiqiy' : 'bekor', qator: [['Tuzilma', toliqNomi(o)], ['Faoliyat joyi', joyi(o)], ['Ro‘yxatga olingan sana', bugunSana(new Date(o.certIssuedAt!))]] } : null
  const m = (await p.find({ collection: 'student-org-members', where: { certCode: { equals: kod } }, limit: 1, depth: 1, ...TO })).docs[0]
  const t = m && typeof m.org === 'object' ? m.org : null
  if (!m?.certNo || !t) return null
  const holat = m.status !== 'qabul' || t.status !== 'qabul' || !(await egasiAmalda(m.chat)) ? 'bekor' : m.certValidUntil && m.certValidUntil < bugunSana() ? 'muddati' : 'haqiqiy'
  return { no: m.certNo, holat, qator: [['Egasi', `${m.lastName} ${[...m.firstName][0]?.toUpperCase() ?? ''}.`], ['Vazifasi', m.role === 'rahbar' ? 'Tuzilma rahbari' : 'Tuzilma a’zosi'], ['Tuzilma', toliqNomi(t)], ['Faoliyat joyi', joyi(t)], ['Berilgan sana', bugunSana(new Date(m.certIssuedAt!))], ...(m.certValidUntil ? [['Amal qilish muddati', m.certValidUntil] as [string, string]] : [])] }
}
