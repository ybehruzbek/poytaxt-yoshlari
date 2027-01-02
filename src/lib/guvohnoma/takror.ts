import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { getPayload, type Payload, type Where } from 'payload'

import { tekis } from '@/lib/qidir'
import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'
import type { Membership } from '@/payload-types'

import { type Daraja, guvohnomaHolati, isDaraja } from './daraja'
import { amalQilishMuddati, bugunSana } from './muddat'
import { saylanganMuddati } from './saylangan'
import { yangiKod, yangiRaqam, yangiToken } from './raqam'
import { OZ_FARQI } from './tahrir-matn'
import { birOdam, oxshashOdam } from './shaxs-kaliti'

/**
 * Bir odamga bitta guvohnoma. Ism, sana va Telegram bir xil bo‘lsa, eski guvohnoma yangilanadi (raqami o‘zgarmaydi);
 * faqat bittasi (yoki telefoni, surati) mos kelsa, ariza guvohnomasiz saqlanadi va qarorni xodim qabul qiladi (“tekshir”).
 * Telegram hisobi butunlay boshqa odamga tegishli bo‘lsa (ismi ham, sanasi ham boshqa), ariza qabul qilinmaydi (“band”).
 */
export const SURAT_BEGONA = 'Yuklangan surat boshqa a’zoning guvohnomasida ham bor.'
/** A’zo o‘z sahifasidan ism yoki sanani tuzatishni so‘ragan: `dupOf` — o‘zining guvohnomasi */
export const TUZATISH = 'A’zo o‘z guvohnomasidagi ma’lumotni tuzatishni so‘ragan.'
export const SHU_TELEGRAM = 'Shu Telegram hisobi bilan boshqa ism yoki tug‘ilgan sanaga guvohnoma berilgan.'
export const ROYXATSIZ = 'O‘qish joyi OTTlar ro‘yxatida topilmadi. Nomi to‘g‘riligini tekshiring.'
/** Xodim o‘qish joyini ro‘yxatdan tanlagach, tekshiruv sababi o‘rniga ko‘rinadi */
export const JOYI_TOGRI = 'O‘qish joyi ro‘yxatdagi nomga to‘g‘rilangan. Qolgan ma’lumotlarni tekshirib, guvohnoma bering.'
/**
 * Arizani rad etish sabablari: birinchisi tekshiruvning o‘zi topgan sabab, xodim boshqasini tanlashi yoki yozishi mumkin.
 * Matn arizachiga yuboriladi, shuning uchun boshqa a’zoning ma’lumoti yozilmaydi.
 */
export function radSabablari(sabab: string | null | undefined, o: { takror: boolean; joyTogri?: boolean }): string[] {
  if (sabab === TUZATISH) return ['So‘ralgan o‘zgarish tasdiqlanmadi', 'Ism yoki familiya hujjatdagidek yozilmagan']
  const topilgan =
    sabab === ROYXATSIZ ? (o.joyTogri ? '' : 'O‘qish joyi oliy ta’lim tashkilotlari ro‘yxatida topilmadi')
    : sabab === SURAT_BEGONA ? 'Yuklangan surat boshqa a’zoning guvohnomasida ham bor'
    : sabab === SHU_TELEGRAM ? 'Shu Telegram hisobi bilan boshqa shaxsga guvohnoma berilgan'
    : sabab?.startsWith(OZ_FARQI) ? 'Arizadagi ma’lumot amaldagi guvohnomangizdagidan farq qiladi'
    : o.takror ? 'Shu ism va tug‘ilgan sana bilan guvohnoma avval berilgan' : ''
  return [...(topilgan ? [topilgan] : []), 'Arizadagi ma’lumotlar tasdiqlanmadi', 'Ism yoki familiya hujjatdagidek yozilmagan', 'Surat talabga mos emas']
}
/** Ariza berilganda guvohnoma shu Telegram hisobiniki edi: qaror paytida ham shunday bo‘lishi shart. Boshqa sabablarda hisob ataylab almashishi mumkin */
export const oziniki = (sabab: string | null | undefined) => !!sabab && ([TUZATISH, SURAT_BEGONA, SHU_TELEGRAM, ROYXATSIZ].includes(sabab) || sabab.startsWith(OZ_FARQI))
export type Takror = { tur: 'yangilash' | 'tekshir' | 'band'; m: Membership; sabab: string; izoh?: string }
type Arizachi = { lastName: string; firstName: string; birthDate: string; phone: string }

export async function takrorTop(payload: Payload, a: Arizachi, chat: number | undefined, suratlar: number[] = []): Promise<Takror | null> {
  const or: Where[] = [{ birthDate: { equals: a.birthDate } }, { phone: { equals: a.phone } }, ...(chat ? [{ tgChat: { equals: chat } }] : []), ...(suratlar.length ? [{ photo: { in: suratlar } }] : [])]
  const r = await payload.find({ collection: 'memberships', where: { and: [{ certNo: { exists: true } }, { or }] }, sort: '-createdAt', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const bugun = bugunSana()
  // “qayta olsin” deb bekor qilingan guvohnoma o‘z egasiga (shu Telegram hisobiga) to‘siq bo‘lmaydi
  const l = r.docs.filter((m) => !(m.certReissue && m.certRevokedAt && m.status !== 'rad' && chat && m.tgChat === chat))
  const odam = l.filter((m) => birOdam(m, a))
  const tg = chat ? l.filter((m) => m.tgChat === chat) : []
  const ozi = odam.find((m) => chat && m.tgChat === chat && guvohnomaHolati(m, bugun) === 'haqiqiy')
  const suratli = l.filter((m) => typeof m.photo === 'number' && suratlar.includes(m.photo))
  // o‘z guvohnomasini yangilayotgan odam ham boshqa a’zoning suratini qo‘ya olmaydi
  if (ozi) return suratli.some((m) => !birOdam(m, a)) ? { tur: 'tekshir', m: ozi, sabab: SURAT_BEGONA } : { tur: 'yangilash', m: ozi, sabab: '' }
  // Telegram hisobi boshqa odamniki bo‘lsa, javob hamisha bir xil: boshqa a’zolar bilan o‘xshashlik arizachiga bilinmaydi.
  // Xatosini tuzatayotgan odamda ism yoki sanadan kamida bittasi saqlanib qoladi; hammasi boshqa bo‘lsa — boshqa odam
  const oxshash = (m: Membership) => m.birthDate === a.birthDate || [m.lastName, m.firstName].some((x) => [a.lastName, a.firstName].some((y) => tekis(x ?? '') === tekis(y)))
  const band = tg.find((m) => guvohnomaHolati(m, bugun) === 'haqiqiy')
  if (band && !tg.some(oxshash)) return { tur: 'band', m: band, sabab: '' }
  // butunlay bekor qilingan guvohnoma egasi qayta ariza bilan o‘zi yangisini ololmaydi
  const amalda = (x: Membership[]) => x.find((m) => guvohnomaHolati(m, bugun) === 'haqiqiy') ?? x[0]
  const topildi: [Membership | undefined, string][] = [
    [amalda(odam), 'Shu ism va tug‘ilgan sana bilan avval guvohnoma berilgan, lekin Telegram hisobi boshqa.'],
    [amalda(tg), SHU_TELEGRAM],
    [amalda(l.filter((m) => oxshashOdam(m, a))), 'Tug‘ilgan sanasi bir xil, ism-familiyasi juda o‘xshash a’zo bor.'],
    [amalda(suratli), 'Shu surat bilan boshqa ismga guvohnoma berilgan.'],
    [amalda(l.filter((m) => m.phone === a.phone)), 'Shu telefon raqami bilan boshqa ismga guvohnoma berilgan.'],
  ]
  const t = topildi.find(([m]) => m)
  if (!t?.[0]) return null
  // asosiysidan boshqa mosliklar ham xodimga ko‘rinadi (ichki izoh)
  const yana = topildi.filter(([m]) => m && m.id !== t[0]!.id).map(([m, s]) => `${m!.certNo}, ${m!.name}: ${s}`)
  return { tur: 'tekshir', m: t[0], sabab: t[1], izoh: yana.length ? `Diqqat, yana o‘xshash a’zolar bor:\n${yana.join('\n')}` : undefined }
}

/**
 * Shu odamning amaldagi boshqa guvohnomasi: ismi va sanasi yoki Telegram hisobi bir xil. Guvohnoma berish va tiklashdan oldin tekshiriladi.
 * `korilgan` — xodim solishtirib, “boshqa odam” degan a’zo: u faqat ism, sana va hisob uchalasi bir xil bo‘lsa to‘siq bo‘ladi.
 */
export async function boshqaAmaldagi(payload: Payload, a: Pick<Membership, 'id' | 'lastName' | 'firstName' | 'birthDate' | 'tgChat'>, korilgan?: number | null): Promise<Membership | null> {
  const chat = (x: Pick<Membership, 'tgChat'>) => (typeof x.tgChat === 'object' ? x.tgChat?.id : x.tgChat) ?? null
  const or: Where[] = [...(a.birthDate ? [{ birthDate: { equals: a.birthDate } }] : []), ...(chat(a) ? [{ tgChat: { equals: chat(a) } }] : [])]
  if (!or.length) return null
  const r = await payload.find({ collection: 'memberships', where: { and: [{ id: { not_equals: a.id } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }, { or }] }, limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const bugun = bugunSana()
  const shaxs = { lastName: a.lastName ?? '', firstName: a.firstName ?? '', birthDate: a.birthDate ?? '' }
  return (
    r.docs.find((m) => {
      if (guvohnomaHolati(m, bugun) !== 'haqiqiy') return false
      const odam = birOdam(m, shaxs)
      const hisob = !!chat(a) && chat(m) === chat(a)
      return m.id === korilgan ? odam && hisob : odam || hisob
    }) ?? null
  )
}

const MALUMOT = ['name', 'lastName', 'firstName', 'patronymic', 'birthDate', 'birthYear', 'gender', 'citizenship', 'phone', 'email', 'place', 'band', 'region', 'photo', 'tgChat'] as const
export type Malumot = Partial<Pick<Membership, (typeof MALUMOT)[number]>>

/** Yutuqlari, tadbirlari, ballari va kirish kodi yangi Telegram hisobiga o‘tadi. Yangi hisob shu tadbirga o‘zi yozilgan bo‘lsa, kelgani ustun turadi, ikkinchisi olib tashlanadi */
export async function tadbirlariniKochir(eski: number, yangi: number): Promise<void> {
  if (eski === yangi) return
  await (await drizzle()).transaction(async (tx) => {
    await tx.execute(sql`UPDATE "achievements" SET "chat_id" = ${yangi}, "updated_at" = now() WHERE "chat_id" = ${eski}`)
    await tx.execute(sql`DELETE FROM "meet_people" p USING "meet_people" q WHERE p."meet_id" = q."meet_id" AND ((p."chat_id" = ${yangi} AND q."chat_id" = ${eski} AND p."came_at" IS NULL AND (q."came_at" IS NOT NULL OR p."status" = 'taklif'))
      OR (p."chat_id" = ${eski} AND q."chat_id" = ${yangi} AND NOT (q."came_at" IS NULL AND (p."came_at" IS NOT NULL OR q."status" = 'taklif'))))`)
    await tx.execute(sql`UPDATE "meet_people" SET "chat_id" = ${yangi}, "key" = "meet_id" || ':' || ${String(yangi)}, "inviter_id" = NULLIF("inviter_id", ${yangi}), "updated_at" = now() WHERE "chat_id" = ${eski}`)
    await tx.execute(sql`UPDATE "meet_people" SET "inviter_id" = CASE WHEN "chat_id" = ${yangi} THEN NULL ELSE ${yangi}::integer END WHERE "inviter_id" = ${eski}`)
    // tuzilma rahbarligi va a’zoligi ham o‘tadi; eski hisobdagi shaxsiy havolalar ishlamay qoladi. Yangi hisob o‘sha tuzilmaga o‘zi yozilgan bo‘lsa, amaldagi a’zolik qoladi
    await tx.execute(sql`DELETE FROM "student_org_members" p USING "student_org_members" q WHERE p."org_id" = q."org_id" AND ((p."chat_id" = ${yangi} AND q."chat_id" = ${eski} AND (q."status" = 'qabul' OR p."status" <> 'qabul'))
      OR (p."chat_id" = ${eski} AND q."chat_id" = ${yangi} AND p."status" <> 'qabul' AND q."status" = 'qabul'))`)
    for (const x of (await tx.execute(sql`SELECT "id", "cert_token" FROM "student_org_members" WHERE "chat_id" = ${eski}`)).rows)
      await tx.execute(sql`UPDATE "student_org_members" SET "chat_id" = ${yangi}, "key" = "org_id" || ':' || ${String(yangi)}, "cert_token" = ${x.cert_token ? yangiToken() : null}, "updated_at" = now() WHERE "id" = ${Number(x.id)}`)
    for (const x of (await tx.execute(sql`SELECT "id" FROM "student_orgs" WHERE "head_id" = ${eski}`)).rows)
      await tx.execute(sql`UPDATE "student_orgs" SET "head_id" = ${yangi}, "cert_token" = ${yangiToken()}, "updated_at" = now() WHERE "id" = ${Number(x.id)}`)
  })
}

/** Eski guvohnomaga yangi ma’lumot yoziladi: raqami, bosqichi va berilgan sanasi o‘zgarmaydi. Telegram hisobi almashsa, eski shaxsiy havola ishlamay qoladi */
export async function yangila(payload: Payload, eski: Membership, y: Malumot): Promise<void> {
  const chat = (m: Malumot) => (m.tgChat && typeof m.tgChat === 'object' ? m.tgChat.id : (m.tgChat ?? null))
  const almashdi = !!chat(y) && chat(y) !== chat(eski)
  const data = Object.fromEntries(MALUMOT.map((k) => [k, y[k] ?? null])) as Malumot
  await payload.update({ collection: 'memberships', id: eski.id, data: { ...data, tgChat: y.tgChat ?? eski.tgChat, certValidUntil: amalQilishMuddati(y.birthDate!, await saylanganMuddati(y.tgChat ?? eski.tgChat, y)), ...(almashdi ? { certToken: yangiToken() } : {}) }, overrideAccess: true })
  if (almashdi && chat(eski)) await tadbirlariniKochir(chat(eski)!, chat(y)!).catch((e) => logError('tadbir-kochirish', e))
  const surat = typeof eski.photo === 'object' ? eski.photo?.id : eski.photo
  const yangi = typeof y.photo === 'object' ? y.photo?.id : y.photo
  if (surat && surat !== yangi) await payload.delete({ collection: 'membership-photos', id: surat, overrideAccess: true }).catch((e) => logError('surat', e))
}

/**
 * Ma’lumoti xato bo‘lgani yoki bot bloklangani uchun “qayta olsin” deb bekor qilingan guvohnomaning bosqichi yangisiga o‘tadi:
 * a’zo qilgan ishlarini yo‘qotmaydi. Butunlay bekor qilingan guvohnomaniki o‘tmaydi.
 */
async function avvalgiBosqich(payload: Payload, birthDate: string, a: Pick<Malumot, 'lastName' | 'firstName' | 'tgChat'>): Promise<Daraja> {
  const chat = (typeof a.tgChat === 'object' ? a.tgChat?.id : a.tgChat) ?? null
  if (!chat) return 'azo'
  const r = await payload.find({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat } }, { certNo: { exists: true } }, { certRevokedAt: { exists: true } }, { certReissue: { equals: true } }, { status: { not_equals: 'rad' } }] }, sort: '-certRevokedAt', limit: 20, depth: 0, pagination: false, overrideAccess: true })
  // bitta xatosi tuzatilgan bo‘lishi mumkin: familiyasi, ismi va sanasidan kamida ikkitasi o‘sha bo‘lsa, bir odam. Telegramini boshqaga bergan odamning bosqichi o‘tmaydi
  const bir = (x?: string | null, y?: string | null) => !!x && !!y && tekis(x) === tekis(y)
  const m = r.docs.find((x) => [x.birthDate === birthDate, bir(x.lastName, a.lastName), bir(x.firstName, a.firstName)].filter(Boolean).length >= 2)
  return isDaraja(m?.level) ? m.level : 'azo'
}

export const yangiGuvohnoma = async (payload: Payload, birthDate: string, a: Pick<Malumot, 'lastName' | 'firstName' | 'tgChat'>) => {
  const bugun = bugunSana()
  return { level: await avvalgiBosqich(payload, birthDate, a), certNo: await yangiRaqam(payload, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: amalQilishMuddati(birthDate, await saylanganMuddati(a.tgChat, a)), certToken: yangiToken(), certCode: yangiKod() }
}

/** Tekshirilayotgan arizani bitta xodim band qiladi: tugma ikki marta bosilsa, ikkinchisi hech narsa qilmaydi */
export async function bandQil(id: number, holat: 'qabul' | 'rad'): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "memberships" SET "status" = ${holat}::"enum_memberships_status", "updated_at" = now() WHERE "id" = ${id} AND "status" = 'tekshir' AND "cert_no" IS NULL RETURNING "id"`)
  return r.rows.length > 0
}
export const bandniQaytar = async (id: number) => (await drizzle()).execute(sql`UPDATE "memberships" SET "status" = 'tekshir' WHERE "id" = ${id} AND "cert_no" IS NULL`).catch(() => null)

let oldingi: Promise<unknown> = Promise.resolve()
/** Bazadagi umumiy qulf: sayt yangilanayotganda eski va yangi jarayon bir necha soniya birga ishlaydi */
async function qulfda<T>(f: () => Promise<T>): Promise<T> {
  const { pool } = (await getPayload({ config })).db as unknown as { pool: { connect: () => Promise<{ query: (q: string) => Promise<unknown>; release: (e?: boolean) => void }> } }
  const c = await pool.connect()
  let buzuq = false
  try {
    await c.query('BEGIN')
    await c.query("SET LOCAL lock_timeout = '20s'")
    await c.query('SELECT pg_advisory_xact_lock(715202601)')
    return await f()
  } finally {
    await c.query('COMMIT').catch(() => (buzuq = true))
    c.release(buzuq)
  }
}

/** Takrorni qidirish va saqlash birma-bir bajariladi: ketma-ket ikki marta yuborilgan ariza ikkita guvohnoma olmaydi */
export function birmaBir<T>(ish: () => Promise<T>): Promise<T> {
  const f = () => qulfda(ish)
  const r = oldingi.then(f, f)
  oldingi = r.catch(() => {})
  return r
}
