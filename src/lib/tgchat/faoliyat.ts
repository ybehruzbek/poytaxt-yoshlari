import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { fakultetAniqla } from '@/lib/guvohnoma/nom-mos'
import { KURSLAR, talimTogri, toliqNom, YONALISHLAR, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, fakultetTogri, lavozim } from '@/lib/guvohnoma/lavozim'
import { nuqtali } from '@/lib/guvohnoma/muddat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { birIsm, ottYozuvi } from '@/lib/yetakchi/malumot'
import type { Officer, TgChat } from '@/payload-types'

import { botYoqilgan, tg } from './api'
import { xabarBer } from './guvohnoma'
import { db, drizzle, yoz } from './yozish'
import { tayyorFakultetlar } from '@/lib/yetakchi/fakultet'

/**
 * Yoshlar yetakchisi bo‘lmagan odam yetakchi guvohnomasiga ariza berganda: sababi tushuntiriladi va u botning o‘zida faoliyat
 * turini tanlaydi. Arizadagi ism, surat va boshqa ma’lumot saqlanadi, faqat koordinatorga kerak bo‘lgani so‘raladi. Keyin ariza
 * odatdagi yo‘ldan boradi: OTT yetakchisi tasdiqlaydi, so‘ng Kengash guvohnoma beradi.
 * Tugmalar: k:p|d|c|ok|q|y:<ariza>[:<tanlov>].
 */
type Post = 'yonalish' | 'fakultet' | 'fakyonalish'
type Savol = 'direction' | 'faculty' | 'major'
type Holat = { id: number; post?: Post; direction?: string; faculty?: string; major?: string; course?: string; kut?: Savol; at?: number }
type Tugma = { text: string; callback_data: string }

const TURLAR: { v: Post; t: string }[] = [
  { v: 'yonalish', t: 'Yo‘nalish koordinatoriman' },
  { v: 'fakultet', t: 'Fakultet bosh koordinatoriman' },
  { v: 'fakyonalish', t: 'Fakultet yo‘nalish koordinatoriman' },
]
/** Xodimga ko‘rinadigan ichki izoh: arizachi yetakchi almashganini bildirgan */
export const DAVO = 'Arizachi botda bildirdi: yetakchi almashgan, yangi saylangan yetakchi o‘zi.'
const KUTISH = 24 * 3600_000
const YIGMA = KURSLAR.flatMap((k) => k.l)
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `k:${d}` })

/** OTTning yetakchisi boshqa odam bo‘lsa, uning ismi. Bitta harf farqi ham qaytadi: avtomatik rad etishdan oldin `yaqinIsm` tekshiriladi. Saytdagi yozuv asosiy; saytda ko‘rsatilmagan bo‘lsa, amaldagi guvohnoma egasi */
export async function boshqaYetakchi(place: string, ism: string): Promise<string | null> {
  const saytda = (await ottYozuvi(place))?.leader?.name?.trim()
  const nom = saytda || (await amaldagiYetakchi(place))?.name
  return nom && !birIsm(nom, ism) ? nom : null
}

/** Bu arizachi tushuntirishni ariza berganda oldi: kutayotganlarga boradigan xabar unga takror ketmaydi */
export const xabarOldi = async (id: number) => void (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`yetakchisiz:${id}`}, now(), now()) ON CONFLICT ("key") DO NOTHING`))

/** Koordinator arizasi qabul qilinganda arizachiga boradigan xabar: saytdagi shakl va bot uchun bitta matn */
export function koordinatorQabulMatni(o: { post: string; place: string; direction?: string | null; faculty?: string | null }, yetakchi: { name: string } | null, havola: string): string {
  return [
    `Arizangiz qabul qilindi: ${toliqNom(o)}.`,
    yetakchi
      ? `Endi uni oliy ta’lim tashkilotingizning yoshlar yetakchisi ko‘rib chiqadi: ${yetakchi.name}. Yetakchingiz tasdiqlagandan so‘ng, Toshkent shahar hududiy Kengashi Sizga guvohnoma taqdim etadi.`
      : 'Oliy ta’lim tashkilotingizning yoshlar yetakchisi hali guvohnoma olmagan, shu sababli uning shaxsiy kabineti ochilmagan. Avval u guvohnoma oladi va kabineti ochiladi, shundan keyin hozirgi arizangiz unga o‘zi yetib boradi. Yetakchingiz tasdiqlagandan so‘ng, Toshkent shahar hududiy Kengashi Sizga guvohnoma taqdim etadi.',
    yetakchi
      ? 'Guvohnomani tezroq olish istagida bo‘lsangiz, yoshlar yetakchingizga qo‘ng‘iroq qilib, yuborgan arizangizni o‘z shaxsiy kabineti orqali tasdiqlashini so‘rashingiz mumkin.'
      : 'Guvohnomani tezroq olish istagida bo‘lsangiz, yoshlar yetakchingizdan avval o‘zi guvohnoma olish uchun saytda ariza berishini so‘rang.',
    `Ariza holati: ${havola}\nHavola shaxsiy, uni boshqalarga bermang.`,
  ].join('\n\n')
}

const holat = (c: TgChat): Holat | null => (c.arizaHolat && typeof c.arizaHolat === 'object' && !Array.isArray(c.arizaHolat) ? (c.arizaHolat as unknown as Holat) : null)
async function holatQoy(c: TgChat, h: Holat | null): Promise<void> {
  c.arizaHolat = h as never
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "ariza_holat" = ${h ? JSON.stringify(h) : null}::jsonb WHERE "id" = ${c.id}`)
}

/** Yetakchi emasligi aytiladi va faoliyat turi so‘raladi */
export async function yetakchiEmasXabari(id: number): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const payload = await db()
    const o = await payload.findByID({ collection: 'officers', id, depth: 1, overrideAccess: true, disableErrors: true })
    const chat = o?.tgChat && typeof o.tgChat === 'object' ? o.tgChat : null
    if (!o || !chat || chat.blocked) return
    const nom = await boshqaYetakchi(o.place, o.name)
    const text = [
      `Kechirasiz, Siz ${o.place} yoshlar yetakchisi emassiz.${nom ? ` Bu oliy ta’lim tashkilotining yoshlar yetakchisi: ${nom}.` : ''} Shu sababli Sizga yoshlar yetakchisi guvohnomasi berilmaydi.`,
      'Yoshlar kengashi a’zosi, ya’ni yo‘nalish yoki fakultet koordinatori bo‘lsangiz, pastdan faoliyat turingizni belgilang. Arizangizni qaytadan to‘ldirish shart emas, faqat bir necha savolga javob berasiz.',
      'Yoshlar yetakchingiz Sizni o‘z kabineti orqali tasdiqlagandan so‘ng, Kengash Sizga guvohnoma taqdim etadi.',
    ].join('\n\n')
    const tugmalar = [...TURLAR.map((t) => [cb(t.t, `p:${id}:${t.v}`)]), ...(o.note?.includes(DAVO) ? [] : [[cb('Yetakchi almashgan, yangi yetakchi menman', `y:${id}`)]])]
    const m = await tg<{ message_id: number }>('sendMessage', { chat_id: chat.chatId, text, reply_markup: { inline_keyboard: tugmalar }, link_preview_options: { is_disabled: true } })
    await yoz(chat.id, { dir: 'out', text, key: `${chat.chatId}:${m.message_id}` })
  } catch (e) {
    logError('telegram-faoliyat', e)
  }
}

/** Faqat shu odamning rad etilgan yetakchi arizasi */
async function arizasi(chat: TgChat, id: number): Promise<Officer | null> {
  const o = await (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  return o && o.tgChat === chat.id && o.status === 'rad' && o.post === 'yetakchi' && !o.certNo ? o : null
}

async function korsat(chat: TgChat, msg: number | undefined, text: string, tugmalar: Tugma[][]): Promise<void> {
  const x = { chat_id: chat.chatId, text, reply_markup: { inline_keyboard: tugmalar }, link_preview_options: { is_disabled: true } }
  if (msg) {
    try {
      return void (await tg('editMessageText', { ...x, message_id: msg }))
    } catch (e) {
      if (/not modified/i.test(String((e as Error)?.message))) return
    }
  }
  await tg('sendMessage', x)
}

/** Navbatdagi savol; hammasi to‘lgan bo‘lsa — yuborishdan oldingi ko‘rinish */
async function davom(chat: TgChat, h: Holat, msg?: number, xato = ''): Promise<void> {
  const { id } = h
  const boshidan = [cb('Boshidan boshlash', `q:${id}`)]
  const sora = async (kut: Savol, matn: string) => {
    await holatQoy(chat, { ...h, kut, at: Date.now() })
    await korsat(chat, msg, [xato, matn].filter(Boolean).join('\n\n'), [boshidan])
  }
  const yangi = { ...h, kut: undefined, at: Date.now() }
  if (!h.post) {
    await holatQoy(chat, yangi)
    return korsat(chat, msg, 'Faoliyat turingizni belgilang.', TURLAR.map((t) => [cb(t.t, `p:${id}:${t.v}`)]))
  }
  if (h.post !== 'fakultet' && !h.direction) {
    if (h.kut === 'direction') return sora('direction', 'Yo‘nalishingiz nomini yozing, masalan: Ekologiya va yashil hudud. “Yo‘nalishi” va “koordinatori” so‘zlarisiz yozing.')
    await holatQoy(chat, yangi)
    return korsat(chat, msg, 'Yo‘nalishingizni tanlang.', [...YONALISHLAR.map((y, i) => [cb(y, `d:${id}:${i}`)]), [cb('Boshqa yo‘nalish', `d:${id}:x`)], boshidan])
  }
  if (h.post !== 'yonalish' && !h.faculty) return sora('faculty', 'Fakultetingiz nomini yozing, masalan: Menejment fakulteti.')
  if (!h.major) return sora('major', 'Ta’lim yo‘nalishingizni to‘liq yozing, masalan: Yurisprudensiya.')
  if (!h.course) {
    await holatQoy(chat, yangi)
    const l = YIGMA.map((c, i) => cb(c.replace(' talabasi', ''), `c:${id}:${i}`))
    return korsat(chat, msg, 'Kursingizni tanlang.', [...l.flatMap((_, i) => (i % 2 ? [] : [l.slice(i, i + 2)])), boshidan])
  }
  const o = await arizasi(chat, id)
  if (!o) return yopildi(chat, msg)
  await holatQoy(chat, yangi)
  await korsat(
    chat,
    msg,
    [
      'Ma’lumotlaringizni tekshiring:',
      '',
      o.name,
      toliqNom({ post: h.post, place: o.place, direction: h.direction, faculty: h.faculty }),
      ...(h.post === 'yonalish' ? [] : [o.place]),
      `Ta’lim yo‘nalishi: ${h.major}`,
      `Kursi: ${h.course}`,
      `Saylangan sana: ${nuqtali(o.appointedAt)}`,
      '',
      '“Yuborish” tugmasini bossangiz, guvohnoma berilgach ismingiz, suratingiz, faoliyat turingiz, kursingiz va ta’lim yo‘nalishingiz saytdagi yoshlar kengashi sahifasida ko‘rsatilishiga rozilik bildirasiz.',
    ].join('\n'),
    [[cb('Yuborish', `ok:${id}`)], boshidan],
  )
}
async function yopildi(chat: TgChat, msg?: number): Promise<void> {
  await holatQoy(chat, null)
  await korsat(chat, msg, 'Bu ariza allaqachon yuborilgan yoki ko‘rib chiqilgan. Holatini bilish uchun shu yerga yozing.', [])
}

async function topshir(chat: TgChat, h: Holat, msg?: number): Promise<string | undefined> {
  const o = await arizasi(chat, h.id)
  if (!o || !h.post || !h.major || !h.course) return void (await (o ? davom(chat, h, msg) : yopildi(chat, msg)))
  const bor = await (await db()).count({ collection: 'officers', where: { and: [{ tgChat: { equals: chat.id } }, { post: { equals: h.post } }, { status: { in: ['yangi', 'tavsiya', 'qabul'] } }, { certRevokedAt: { exists: false } }] }, overrideAccess: true })
  if (bor.totalDocs) return void (await korsat(chat, msg, `Sizda “${lavozim(h.post).t}” faoliyat turi bo‘yicha ariza yoki guvohnoma bor. Natija shu yerga keladi.`, [[cb('Boshqa faoliyat turini tanlash', `q:${h.id}`)]]))
  const yetakchi = await amaldagiYetakchi(o.place)
  const unit = [h.direction, h.faculty].filter(Boolean).join(', ')
  // bitta amal: tugma ikki marta bosilsa ham ariza bir marta yuboriladi
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = ${yetakchi ? 'tavsiya' : 'yangi'}::"enum_officers_status", "post" = ${h.post}::"enum_officers_post", "direction" = ${h.direction ?? null}, "faculty" = ${h.faculty ?? null},
      "unit" = ${unit}, "major" = ${h.major}, "course" = ${h.course}, "publish" = true, "leader_review" = NULL, "leader_note" = NULL, "leader_review_at" = NULL, "updated_at" = now()
    WHERE "id" = ${o.id} AND "tg_chat_id" = ${chat.id} AND "status" = 'rad' AND "post" = 'yetakchi' AND "cert_no" IS NULL RETURNING "id"`)
  if (!r.rows.length) return void (await yopildi(chat, msg))
  await xabarOldi(o.id)
  await holatQoy(chat, null)
  const nom = toliqNom({ post: h.post, place: o.place, direction: h.direction, faculty: h.faculty })
  await korsat(chat, msg, 'Faoliyat turingiz belgilandi, arizangiz yuborildi.', [])
  await xabarBer(chat.id, koordinatorQabulMatni({ post: h.post, place: o.place, direction: h.direction, faculty: h.faculty }, yetakchi, `${SITE}/uz/guvohnoma/${o.certToken}`))
  if (typeof yetakchi?.tgChat === 'number') await xabarBer(yetakchi.tgChat, `Koordinatorlikka yangi ariza: ${o.name}. ${nom}.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi`)
  return 'Yuborildi'
}

export async function faoliyatTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  const m = /^k:(p|d|c|ok|q|y):(\d{1,9})(?::(\w{1,12}))?$/.exec(data)
  if (!m) return undefined
  const [, amal, xom, qiymat] = m
  const id = Number(xom)
  const o = await arizasi(chat, id)
  if (!o) return void (await yopildi(chat, msg))
  const eski = holat(chat)
  const h: Holat = eski?.id === id ? eski : { id }
  if (amal === 'q') return void (await davom(chat, { id }, msg))
  if (amal === 'y') {
    const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'yangi', "note" = concat_ws(E'\n', NULLIF("note", ''), ${DAVO}::text), "updated_at" = now() WHERE "id" = ${id} AND "status" = 'rad' AND "post" = 'yetakchi' AND "cert_no" IS NULL AND COALESCE("note", '') NOT LIKE ${`%${DAVO}%`} RETURNING "id"`)
    if (!r.rows.length) return void (await yopildi(chat, msg))
    await holatQoy(chat, null)
    await korsat(chat, msg, 'Arizangiz Kengashga yuborildi. Kengash saylov natijasini tekshiradi va javobini shu yerga yozadi. Hisobot-saylov yig‘ilishi bayonnomasi bo‘lsa, uni ham shu yerga yuboring.', [])
    return 'Kengashga yuborildi'
  }
  if (amal === 'ok') return topshir(chat, h, msg)
  if (amal === 'p') {
    const post = TURLAR.find((t) => t.v === qiymat)?.v
    return post ? void (await davom(chat, { id, post }, msg)) : undefined
  }
  if (amal === 'd') {
    if (qiymat === 'x') return void (await davom(chat, { ...h, direction: undefined, kut: 'direction' }, msg))
    const direction = YONALISHLAR[Number(qiymat)]
    return direction ? void (await davom(chat, { ...h, direction, kut: undefined }, msg)) : undefined
  }
  const course = YIGMA[Number(qiymat)]
  return course ? void (await davom(chat, { ...h, course }, msg)) : undefined
}

/** Tayyor ro‘yxatda shu fakultet (imlosi bir oz boshqacha bo‘lsa ham) bor bo‘lsa, ro‘yxatdagi nom olinadi: arizani yetakchi baribir ko‘radi */
async function fakultetMos(chat: TgChat, id: number, nom: string): Promise<string> {
  const place = (await arizasi(chat, id))?.place
  const f = fakultetAniqla(nom, place ? await tayyorFakultetlar(place) : [])
  return 'nom' in f ? f.nom : f.oxshash
}

/** So‘ralgan nom yozildimi: yo‘nalish, fakultet yoki ta’lim yo‘nalishi. Tegishli bo‘lmasa, xabar odatdagi yo‘ldan boradi */
export async function faoliyatMatni(chat: TgChat, xom: string): Promise<boolean> {
  const h = holat(chat)
  if (!h?.kut || !xom || xom.startsWith('/') || Date.now() - (h.at ?? 0) > KUTISH) return false
  if (!(await arizasi(chat, h.id))) return (await holatQoy(chat, null), false)
  const matn = xom.trim().replace(/\s+/g, ' ')
  const nom = matn.length > 120 ? matn : toJoriyAlifbo(matn)
  const yana = (s: string) => davom(chat, h, undefined, s)
  if (h.kut === 'major') {
    if (!talimTogri(nom)) return (await yana('Ta’lim yo‘nalishi nomini lotin yozuvida, nuqta va havolasiz yozing (100 belgigacha).'), true)
    return (await davom(chat, { ...h, major: nom, kut: undefined }), true)
  }
  const v = h.kut === 'faculty' ? await fakultetMos(chat, h.id, nom) : yonalishNomi(nom)
  if (!fakultetTogri(v)) return (await yana(`Nomini lotin yozuvida, nuqta va havolasiz yozing (${FAKULTET_MAX} belgigacha).`), true)
  return (await davom(chat, { ...h, [h.kut]: v, kut: undefined }), true)
}

/**
 * Yetakchisi hali guvohnoma olmagan OTTlarning avvalgi koordinator arizalari: arizachiga nega kutayotgani bir marta tushuntiriladi.
 * Yangi arizachilar buni ariza qabul qilingan zahoti oladi, shuning uchun faqat shu sanagacha berilgan arizalar olinadi.
 */
const AVVALGI = '2026-12-31T00:00:00+05:00'
const TUGASH = '2027-01-10T00:00:00+05:00'
export async function kutayotganlargaXabar(soat: number): Promise<number> {
  // band qilingan kalitlar 30 kundan keyin tozalanadi: undan oldin bu bir martalik ish butunlay to‘xtaydi
  if (!botYoqilgan() || soat < 9 || soat >= 21 || Date.now() > Date.parse(TUGASH)) return 0
  const d = await drizzle()
  // bir martada 10 tadan: kalit yuborishdan oldin band qilinadi, ikkinchi marta ketmaydi
  const l = (await d.execute(sql`SELECT o."id", o."post"::text AS post, o."place", o."direction", o."faculty", o."tg_chat_id" AS chat, o."cert_token" AS token FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND c."blocked" IS NOT TRUE
    WHERE o."status" = 'yangi' AND o."cert_no" IS NULL AND o."leader_review" IS NULL AND o."post" IN ('fakultet', 'yonalish', 'fakyonalish') AND o."created_at" < ${AVVALGI}::timestamptz
      AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = 'yetakchisiz:' || o."id") ORDER BY o."id" LIMIT 10`)).rows as { id: number; post: string; place: string; direction: string | null; faculty: string | null; chat: number; token: string }[]
  let n = 0
  for (const o of l) {
    if (await amaldagiYetakchi(o.place)) continue // shu daqiqada yetakchisiga o‘tadi
    const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`yetakchisiz:${o.id}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    await xabarBer(o.chat, koordinatorQabulMatni(o, null, `${SITE}/uz/guvohnoma/${o.token}`))
    n++
  }
  return n
}
