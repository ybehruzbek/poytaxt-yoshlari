import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { fakultetNomi, ottTuri, toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { fakultetTogri, KAFEDRA, KAFEDRA_MATNI, type Lavozim, lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle, type Tx } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { koordinatorligi } from './bitta'
import type { Farq } from './malumot'
import { jurnal, koordinatorTop } from './sorov'
import { javobKut, javobYoli } from './suhbat'
import { birlik, koordinatorTuzat, type Raqib } from './tuzatish'

/**
 * Yoshlar kengashidagi o‘rin: OTT, faoliyat turi (darajasi) va yo‘nalish yoki fakultet. Bitta o‘rinda bir nechta koordinator bo‘lishi mumkin.
 * Darajani yetakchi o‘zi belgilaydi: arizani tasdiqlashdan oldin, tasdiqlagandan keyin va guvohnoma berilgach ham.
 */
export type Joy = { post: Lavozim; direction: string; faculty: string }
type R = { ok: boolean; message: string }
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'

/** “Universitet darajasi” yoki “Fakultet darajasi” */
export const darajasi = (post: string, place: string) => `${post === 'yonalish' ? ottTuri(place) : 'Fakultet'} darajasi`
export const raqibMatni = (r: Raqib) => (r.certNo ? `${r.name}, ${r.certNo}` : `${r.name}, arizasi tasdiqlangan`)

/** Faoliyat turiga kerak bo‘lmagan maydon bo‘shatiladi, keragi tekshiriladi */
export function joyTogri(j: Joy): { j: Joy } | { xato: string; k: string } {
  if (!YETAKCHI_KORADI.includes(j.post)) return { xato: 'Faoliyat turini tanlang.', k: 'tur' }
  const t: Joy = { post: j.post, direction: j.post === 'fakultet' ? '' : j.direction, faculty: j.post === 'yonalish' ? '' : j.faculty && fakultetNomi(j.faculty) }
  if (t.post !== 'fakultet' && !fakultetTogri(t.direction)) return { xato: 'Yo‘nalish nomini lotin yozuvida, nuqta va havolasiz kiriting.', k: 'yonalish' }
  // fakultet koordinatori guvohnomasida kafedra yozilmaydi (2027-01-02 qarori)
  if (t.post !== 'yonalish' && KAFEDRA.test(t.faculty)) return { xato: KAFEDRA_MATNI, k: 'fakultet' }
  if (t.post !== 'yonalish' && !fakultetTogri(t.faculty)) return { xato: 'Fakultetni tanlang yoki nomini to‘g‘ri yozing.', k: 'fakultet' }
  return { j: t }
}

const qulf = (tx: Tx, place: string) => tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${place}`}))`)

/** Yetakchi arizani tasdiqlaydi. Bitta yo‘nalishda nechta koordinator bo‘lishini uning o‘zi hal qiladi */
export async function arizaTasdiqla(y: Officer, id: number, fon: (f: () => Promise<unknown>) => void): Promise<R> {
  const yopilgan: { chat: number; unit: string }[] = []
  const natija = await (await drizzle()).transaction(async (tx): Promise<R> => {
    await qulf(tx, y.place)
    const o = (await tx.execute(sql`SELECT "post"::text AS post, "phone", "tg_chat_id" AS chat FROM "officers" WHERE "id" = ${id} AND "status" = 'tavsiya' AND "place" = ${y.place} AND "cert_no" IS NULL FOR UPDATE`)).rows[0] as { post: string; phone: string | null; chat: number | null } | undefined
    if (!o || !YETAKCHI_KORADI.includes(o.post as Lavozim)) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
    const amalda = await koordinatorligi({ chat: o.chat, phone: o.phone, bundan: id }, 'amalda', { tx, kun: uzaytirishKuni() })
    if (amalda) return { ok: false, message: 'Bu odam allaqachon koordinator, bir vaqtda bitta koordinatorlik mumkin. Sahifani yangilang: ariza ma’lumotini guvohnomasiga o‘tkazish yoki arizani yopish mumkin.' }
    // bir odamning shu tashkilotdagi boshqa arizalari yopiladi: Kengashga faqat yetakchi tanlagan bittasi boradi
    if (o.chat) {
      const b = await tx.execute(sql`UPDATE "officers" SET "status" = 'rad', "note" = ${`Yopildi: yetakchi shu odamning № ${id} arizasini tasdiqladi.`}, "updated_at" = now()
        WHERE "tg_chat_id" = ${o.chat} AND "id" <> ${id} AND "place" = ${y.place} AND "post" IN ('fakultet', 'yonalish', 'fakyonalish') AND "status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL RETURNING "id", COALESCE("unit", '') AS unit`)
      for (const x of b.rows) {
        yopilgan.push({ chat: o.chat, unit: String(x.unit) })
        await tx.execute(sql`INSERT INTO "xodim_jurnali" ("tur", "yozuv", "amal", "izoh", "kim", "updated_at", "created_at") VALUES ('officers', ${Number(x.id)}, 'Ortiqcha ariza yopildi', ${`Tasdiqlangani: № ${id}`}, ${`Yetakchi: ${y.name}`}, now(), now())`)
      }
    }
    await tx.execute(sql`UPDATE "officers" SET "status" = 'yangi', "leader_review" = 'ha', "leader_note" = NULL, "leader_review_at" = now(), "updated_at" = now() WHERE "id" = ${id}`)
    return { ok: true, message: `Ariza tasdiqlandi va Kengashga yuborildi.${yopilgan.length ? ' Shu odamning boshqa arizasi yopildi.' : ''}` }
  })
  if (natija.ok) for (const x of yopilgan) fon(() => xabarBer(x.chat, `Yoshlar yetakchingiz arizalaringizdan bittasini tasdiqladi, chunki bir vaqtda bitta koordinatorlik mumkin. Yopilgan ariza: ${x.unit}. Qayta ariza berish shart emas.`))
  return natija
}

/** Guvohnomasi hali berilmagan ariza: yetakchida turgan yoki u tasdiqlab, Kengashga o‘tgan */
export const joyiOzgaradi = (o: Officer) => !o.certNo && YETAKCHI_KORADI.includes(o.post) && (o.status === 'tavsiya' || (o.status === 'yangi' && o.leaderReview === 'ha'))

async function arizaJoyi(y: Officer, o: Officer, j: Joy): Promise<R> {
  const unit = birlik(j)
  const r = await (await drizzle()).transaction(async (tx) => {
    await qulf(tx, y.place)
    const u = await tx.execute(sql`UPDATE "officers" SET "post" = ${j.post}::"enum_officers_post", "direction" = ${j.direction || null}, "faculty" = ${j.faculty || null}, "unit" = ${unit}, "updated_at" = now()
      WHERE "id" = ${o.id} AND "place" = ${y.place} AND "cert_no" IS NULL AND ("status" = 'tavsiya' OR ("status" = 'yangi' AND "leader_review" = 'ha')) AND "updated_at" = ${o.updatedAt}::timestamptz RETURNING "id"`)
    return { soni: u.rows.length }
  })
  return r.soni ? { ok: true, message: 'Saqlandi.' } : { ok: false, message: 'Ariza shu orada o‘zgardi. Sahifani yangilang.' }
}

/** O‘zgarish haqida koordinatorning o‘ziga; guvohnomadagi ma’lumot o‘zgarsa, yangi guvohnoma bilan */
export async function ozgarishXabari(y: Officer, o: Officer, yozuv: Farq[], guvohnoma: boolean, raqam: string): Promise<void> {
  if (typeof o.tgChat !== 'number') return
  const matn = `Yoshlar yetakchingiz ${y.name} Siz haqingizdagi ma’lumotni yangiladi:\n${yozuv.map((d) => `${d.t}: ${d.yangi || 'olib tashlandi'}`).join('\n')}`
  const yol = await javobYoli(y, o.tgChat)
  const gap = yol?.gap ?? 'Xato bo‘lsa, shu yerga yozing.'
  const tarix = `Ma’lumot yangilandi:\n${yozuv.map((d) => `${d.t}: ${d.eski || 'ko‘rsatilmagan'} → ${d.yangi || 'olib tashlandi'}`).join('\n')}`
  if (!guvohnoma) {
    await xabarBer(o.tgChat, `${matn}\n\n${gap}`)
    return javobKut(yol, tarix, matn)
  }
  await guvohnomaOchir(o.tgChat, o.certNo!, 'yangilandi')
  await guvohnomaYubor(o.id, `${matn}\n\nYangilangan guvohnomangiz shu yerda, ${raqam === o.certNo ? 'raqami o‘zgarmadi' : `faoliyat turi o‘zgargani uchun raqami ham yangilandi: ${raqam}`}. ${gap}`, 'rahbar')
  await javobKut(yol, tarix, matn)
}

export const joyFarqi = (o: Officer, j: Joy): Farq[] =>
  [
    { k: 'post', t: 'Faoliyat turi', eski: lavozim(o.post).t as string, yangi: lavozim(j.post).t as string },
    { k: 'direction', t: 'Yo‘nalishi', eski: o.direction ?? '', yangi: j.direction },
    { k: 'faculty', t: 'Fakulteti', eski: o.faculty ?? '', yangi: j.faculty },
  ].filter((d) => d.eski !== d.yangi)

/** Faqat darajasi, yo‘nalishi va fakulteti: kabinetdagi ariza kartasi va bot tugmalari shu yerdan o‘tadi */
export async function joyAlmashtir(y: Officer, id: number, xom: Joy, fon: (f: () => Promise<unknown>) => void): Promise<R & { k?: string }> {
  const t = joyTogri(xom)
  if ('xato' in t) return { ok: false, message: t.xato, k: t.k }
  const { j } = t
  const o = Number.isSafeInteger(id) && id > 0 ? await (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!o || o.place !== y.place) return { ok: false, message: 'Koordinator topilmadi.' }
  const yozuv = joyFarqi(o, j)
  if (!yozuv.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
  const nom = toliqNom({ ...j, place: o.place })
  if (joyiOzgaradi(o)) {
    const r = await arizaJoyi(y, o, j)
    if (!r.ok) return r
    await jurnal(y, o, 'koordinator', yozuv)
    fon(() => ozgarishXabari(y, o, yozuv, false, ''))
    return { ok: true, message: `Saqlandi: ${o.name}, ${nom}.${o.status === 'tavsiya' ? ' Endi arizani tasdiqlang.' : ' Ariza Kengashda, guvohnoma shu ma’lumot bilan beriladi.'}` }
  }
  const amaldagi = await koordinatorTop(y, id)
  if (!amaldagi) return { ok: false, message: 'Bu ariza bo‘yicha qaror qabul qilingan.' }
  const r = await koordinatorTuzat(amaldagi, { post: j.post, direction: j.direction, faculty: j.faculty })
  if (!r.ok) return { ok: false, message: r.xato ?? 'Koordinator ma’lumoti shu orada o‘zgardi. Qayta urinib ko‘ring.' }
  await jurnal(y, amaldagi, 'koordinator', [...yozuv, ...(r.raqam === o.certNo ? [] : [{ k: 'certNo', t: 'Guvohnoma raqami', eski: o.certNo!, yangi: r.raqam }])])
  try {
    revalidatePath(KENGASH, 'page')
  } catch {
    // botdan chaqirilganda so‘rov konteksti yo‘q: sayt sahifasi besh daqiqada o‘zi yangilanadi
  }
  fon(() => ozgarishXabari(y, amaldagi, yozuv, true, r.raqam))
  return { ok: true, message: `Saqlandi: ${o.name}, ${nom}. ${typeof o.tgChat === 'number' ? 'Yangilangan guvohnoma uning Telegramiga yuboriladi' : 'Guvohnomasi yangilandi, Telegrami ulanmagani uchun unga xabar bormaydi'}${r.raqam === o.certNo ? '.' : `, yangi raqami: ${r.raqam}.`}` }
}

export type Hamkasb = { soni: number; kim: string }
/** Shu yo‘nalish, klub yoki fakultetdagi boshqa koordinatorlar: yetakchiga ma’lumot uchun, tasdiqlashga to‘siq emas */
export async function hamkasblar(place: string): Promise<(o: { id: number; post: string; unit?: string | null }) => Hamkasb | null> {
  const r = (await (await drizzle()).execute(sql`SELECT "id", "post"::text AS post, "unit", "name", "cert_no" FROM "officers" WHERE "place" = ${place} AND "post" IN ('fakultet', 'yonalish', 'fakyonalish')
    AND (("status" = 'qabul' AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})) OR ("status" = 'yangi' AND "leader_review" = 'ha' AND "cert_no" IS NULL)) ORDER BY "cert_no" NULLS LAST, "id"`)).rows as { id: number; post: string; unit: string | null; name: string; cert_no: string | null }[]
  const kalit = (s?: string | null) => (s ?? '').toLowerCase().replaceAll('fakulteti', '').replace(/[^\p{L}\p{N}]/gu, '')
  return (o) => {
    const l = r.filter((x) => x.id !== o.id && x.post === o.post && kalit(x.unit) === kalit(o.unit))
    return l.length ? { soni: l.length, kim: `${l.slice(0, 3).map((x) => x.name).join(', ')}${l.length > 3 ? ` va yana ${l.length - 3} nafar` : ''}` } : null
  }
}
