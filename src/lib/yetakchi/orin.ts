import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { fakultetNomi, ottTuri, toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { fakultetTogri, type Lavozim, lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle, type Tx } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import type { Farq } from './malumot'
import { jurnal, koordinatorTop } from './sorov'
import { birlik, koordinatorTuzat, orinEgasi, type Raqib } from './tuzatish'

/**
 * Yoshlar kengashidagi o‘rin: OTT, faoliyat turi (darajasi) va yo‘nalish yoki fakultet. Bitta o‘rinda bitta koordinator bo‘ladi.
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
  if (t.post !== 'yonalish' && !fakultetTogri(t.faculty)) return { xato: 'Fakultetni tanlang yoki nomini to‘g‘ri yozing.', k: 'fakultet' }
  return { j: t }
}

const qulf = (tx: Tx, place: string) => tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${place}`}))`)
export const bandXabari = (r: Raqib) => `Bu o‘rin band: ${raqibMatni(r)}. Bitta o‘ringa bitta koordinator belgilanadi. Koordinatorlardan birining darajasi, yo‘nalishi yoki fakultetini o‘zgartiring.`

/** Yetakchi tasdiqlagan ariza shu o‘rindagi boshqa odam bilan to‘qnashyaptimi: Kengash guvohnoma berolmasligining sababi */
export async function bandTosigi(o: Officer): Promise<string | null> {
  if (o.certNo || o.status !== 'yangi' || o.leaderReview !== 'ha' || !YETAKCHI_KORADI.includes(o.post)) return null
  const r = await orinEgasi(await drizzle(), o.id, o.place, o.post, o.unit ?? '')
  return r ? `Yetakchi bu o‘ringa ikki kishini tasdiqlagan. Ikkinchisi: ${raqibMatni(r)}. Yetakchidan bot orqali aniqlik so‘raladi, u birining darajasi yoki fakultetini o‘zgartirgach guvohnoma beriladi.` : null
}

/** Yetakchi arizani tasdiqlaydi. O‘rin band bo‘lsa, tasdiqlanmaydi: avval daraja aniqlanadi */
export async function arizaTasdiqla(y: Officer, id: number): Promise<R> {
  return (await drizzle()).transaction(async (tx) => {
    await qulf(tx, y.place)
    const o = (await tx.execute(sql`SELECT "post"::text AS post, "unit" FROM "officers" WHERE "id" = ${id} AND "status" = 'tavsiya' AND "place" = ${y.place} AND "cert_no" IS NULL FOR UPDATE`)).rows[0] as { post: string; unit: string | null } | undefined
    if (!o || !YETAKCHI_KORADI.includes(o.post as Lavozim)) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
    const band = await orinEgasi(tx, id, y.place, o.post, o.unit ?? '')
    if (band) return { ok: false, message: `${bandXabari(band)} Arizachi bu o‘ringa belgilanmagan bo‘lsa, arizani rad eting.` }
    await tx.execute(sql`UPDATE "officers" SET "status" = 'yangi', "leader_review" = 'ha', "leader_note" = NULL, "leader_review_at" = now(), "updated_at" = now() WHERE "id" = ${id}`)
    return { ok: true, message: 'Ariza tasdiqlandi va Kengashga yuborildi.' }
  })
}

/** Guvohnomasi hali berilmagan ariza: yetakchida turgan yoki u tasdiqlab, Kengashga o‘tgan */
export const joyiOzgaradi = (o: Officer) => !o.certNo && YETAKCHI_KORADI.includes(o.post) && (o.status === 'tavsiya' || (o.status === 'yangi' && o.leaderReview === 'ha'))

async function arizaJoyi(y: Officer, o: Officer, j: Joy): Promise<R> {
  const unit = birlik(j)
  const r = await (await drizzle()).transaction(async (tx) => {
    await qulf(tx, y.place)
    const band = await orinEgasi(tx, o.id, y.place, j.post, unit)
    if (band) return { band }
    const u = await tx.execute(sql`UPDATE "officers" SET "post" = ${j.post}::"enum_officers_post", "direction" = ${j.direction || null}, "faculty" = ${j.faculty || null}, "unit" = ${unit}, "updated_at" = now()
      WHERE "id" = ${o.id} AND "place" = ${y.place} AND "cert_no" IS NULL AND ("status" = 'tavsiya' OR ("status" = 'yangi' AND "leader_review" = 'ha')) AND "updated_at" = ${o.updatedAt}::timestamptz RETURNING "id"`)
    return { soni: u.rows.length }
  })
  if (r.band) return { ok: false, message: bandXabari(r.band) }
  return r.soni ? { ok: true, message: 'Saqlandi.' } : { ok: false, message: 'Ariza shu orada o‘zgardi. Sahifani yangilang.' }
}

/** O‘zgarish haqida koordinatorning o‘ziga; guvohnomadagi ma’lumot o‘zgarsa, yangi guvohnoma bilan */
export async function ozgarishXabari(y: Officer, o: Officer, yozuv: Farq[], guvohnoma: boolean, raqam: string): Promise<void> {
  if (typeof o.tgChat !== 'number') return
  const matn = `Yoshlar yetakchingiz ${y.name} Siz haqingizdagi ma’lumotni yangiladi:\n${yozuv.map((d) => `${d.t}: ${d.yangi || 'olib tashlandi'}`).join('\n')}`
  if (!guvohnoma) return xabarBer(o.tgChat, `${matn}\n\nXato bo‘lsa, shu yerga yozing.`)
  await guvohnomaOchir(o.tgChat, o.certNo!, 'yangilandi')
  await guvohnomaYubor(o.id, `${matn}\n\nYangilangan guvohnomangiz shu yerda, ${raqam === o.certNo ? 'raqami o‘zgarmadi' : `faoliyat turi o‘zgargani uchun raqami ham yangilandi: ${raqam}`}. Xato bo‘lsa, shu yerga yozing.`, 'rahbar')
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
  if (!r.ok) return { ok: false, message: r.xato ?? (r.band ? bandXabari(r.band) : 'Koordinator ma’lumoti shu orada o‘zgardi. Qayta urinib ko‘ring.') }
  await jurnal(y, amaldagi, 'koordinator', [...yozuv, ...(r.raqam === o.certNo ? [] : [{ k: 'certNo', t: 'Guvohnoma raqami', eski: o.certNo!, yangi: r.raqam }])])
  try {
    revalidatePath(KENGASH, 'page')
  } catch {
    // botdan chaqirilganda so‘rov konteksti yo‘q: sayt sahifasi besh daqiqada o‘zi yangilanadi
  }
  fon(() => ozgarishXabari(y, amaldagi, yozuv, true, r.raqam))
  return { ok: true, message: `Saqlandi: ${o.name}, ${nom}. ${typeof o.tgChat === 'number' ? 'Yangilangan guvohnoma uning Telegramiga yuboriladi' : 'Guvohnomasi yangilandi, Telegrami ulanmagani uchun unga xabar bormaydi'}${r.raqam === o.certNo ? '.' : `, yangi raqami: ${r.raqam}.`}` }
}

/** Shu OTTdagi band o‘rinlar: kartada ogohlantirish uchun */
export async function bandlar(place: string): Promise<(o: { id: number; post: string; unit?: string | null }) => string | null> {
  const r = (await (await drizzle()).execute(sql`SELECT "id", "post"::text AS post, "unit", "name", "cert_no" FROM "officers" WHERE "place" = ${place} AND "post" IN ('fakultet', 'yonalish', 'fakyonalish')
    AND (("status" = 'qabul' AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})) OR ("status" = 'yangi' AND "leader_review" = 'ha' AND "cert_no" IS NULL)) ORDER BY "cert_no" NULLS LAST, "id"`)).rows as { id: number; post: string; unit: string | null; name: string; cert_no: string | null }[]
  const kalit = (s?: string | null) => (s ?? '').toLowerCase().replaceAll('fakulteti', '').replace(/[^\p{L}\p{N}]/gu, '')
  return (o) => {
    const b = r.find((x) => x.id !== o.id && x.post === o.post && kalit(x.unit) === kalit(o.unit))
    return b ? raqibMatni({ id: b.id, name: b.name, certNo: b.cert_no }) : null
  }
}
