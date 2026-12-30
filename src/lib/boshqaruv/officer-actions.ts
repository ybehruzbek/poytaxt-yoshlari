'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { kabinetBer, type Kirish } from '@/lib/guvohnoma/kabinet'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, sanaTogri, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { yangiRahbarRaqam } from '@/lib/guvohnoma/raqam'
import { logError } from '@/lib/log-error'
import { och } from '@/lib/maxfiy'
import { SITE } from '@/lib/seo'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle, type Tx } from '@/lib/tgchat/yozish'
import { arizalarniOtkaz } from '@/lib/yetakchi/otkazish'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { ids, isId, str } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'

type R = { ok: boolean; message: string }
const BRAUZER: R = { ok: false, message: 'Yetakchi parolini ko‘rish va yangilash uchun panelga brauzerda parol bilan kiring.' }
const ruxsat = async (): Promise<R> => ({ ok: false, message: await ruxsatYoq('Bu amal faqat administratorga ruxsat etilgan.') })

// OTT boshlang‘ich tashkiloti yoshlar kengashi sahifalari: tarkib o‘zgarishi bilan yangilanadi
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'

// o‘rin kaliti: “Menejment”, “menejment  fakulteti” va “Menejment fakulteti” bitta o‘rin (tinish belgisi va bo‘shliq hisobga olinmaydi)
const kalit = (t: 'a' | 'b') => sql.raw(`regexp_replace(replace(lower(coalesce(${t}."unit", '')), 'fakulteti', ''), '[^[:alnum:]]', '', 'g')`)

/** Shu o‘rindagi boshqa amaldagi guvohnoma egasi (hududiy koordinator bir nechta bo‘lishi mumkin). Tranzaksiya ichida chaqiriladi. */
async function orinBand(tx: Tx, id: number): Promise<string | null> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('officers:' || "place")) FROM "officers" WHERE "id" = ${id}`)
  const r = await tx.execute(sql`SELECT b."name", b."cert_no" FROM "officers" a JOIN "officers" b
    ON b."id" <> a."id" AND b."place" = a."place" AND b."post" = a."post" AND ${kalit('b')} = ${kalit('a')}
    WHERE a."id" = ${id} AND a."post" <> 'hududiy' AND b."status" = 'qabul' AND b."cert_revoked_at" IS NULL AND (b."cert_valid_until" IS NULL OR b."cert_valid_until" >= ${bugunSana()}) LIMIT 1`)
  const b = r.rows[0]
  return b ? [b.name, b.cert_no].filter(Boolean).join(', ') : null
}

const refresh = () => {
  revalidatePath(KENGASH, 'page')
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

/** Arizani tasdiqlash: raqam beriladi, guvohnoma ochiladi va Telegramga yuboriladi */
export async function tasdiqla(id: number, sanaIn: string, muddatIn: string, korilgan: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const [sana, muddat, bugun] = [str(sanaIn, 10), str(muddatIn, 10), bugunSana()]
  if (!sanaTogri(sana) || sana > bugun) return { ok: false, message: 'Saylangan sanani to‘g‘ri kiriting.' }
  if (!sanaTogri(muddat) || muddat <= bugun) return { ok: false, message: 'Amal qilish muddati bugungi kundan keyin bo‘lishi kerak.' }
  if (muddat > vakolatOxiri(sana)) return { ok: false, message: 'Amal qilish muddati saylangan sanadan boshlab 2,5 yildan oshmaydi.' }
  const payload = await getPayloadClient()
  const db = await drizzle()
  const a = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (typeof a?.tgChat === 'number') {
    const bor = (await payload.find({ collection: 'officers', where: { and: [{ id: { not_equals: id } }, { tgChat: { equals: a.tgChat } }, { post: { equals: a.post } }, { status: { equals: 'qabul' } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs.find((o) => o.certNo && guvohnomaHolati(o, bugun) === 'haqiqiy')
    if (bor) return { ok: false, message: `Bu odamda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${bor.certNo}. Avval uni bekor qiling yoki bu arizani rad eting.` }
  }
  // bitta amal bilan band qilinadi: tugma ikki marta bosilsa ham bitta raqam beriladi
  // va bitta o‘ringa ikki kishi tasdiqlanmaydi: OTT bo‘yicha navbat (qulf) bilan tekshiriladi
  const natija = await db.transaction(async (tx) => {
    const kim = await orinBand(tx, id)
    if (kim) return { kim, rows: [] }
    const b = await tx.execute(sql`UPDATE "officers" o SET "status" = 'qabul' FROM (SELECT "id", "status" FROM "officers" WHERE "id" = ${id} FOR UPDATE) e
    WHERE o."id" = e."id" AND e."status" <> 'qabul' AND o."cert_no" IS NULL AND COALESCE(o."unit", '') = ${String(korilgan)} RETURNING e."status"`)
    return { kim: null, rows: b.rows }
  })
  if (natija.kim) return { ok: false, message: `Bu o‘rinda amaldagi guvohnoma bor: ${natija.kim}. Avval uni bekor qiling.` }
  const band = natija
  if (!band.rows.length) return { ok: false, message: 'Guvohnoma allaqachon berilgan yoki koordinator yo‘nalishini shu orada to‘ldirgan. Sahifani yangilab, qayta ko‘ring.' }
  try {
    const o = await payload.update({
      collection: 'officers',
      id,
      data: { appointedAt: sana, certNo: await yangiRahbarRaqam(payload, a!.post, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: muddat, certRevokedAt: null },
      depth: 0,
      overrideAccess: true,
    })
    after(async () => {
      await guvohnomaYubor(id, `Arizangiz tasdiqlandi. ${lavozim(o.post).bosh} tayyor.`, 'rahbar')
      // yetakchiga kabinet logini va paroli o‘zi yaratiladi va faqat uning Telegramiga boradi
      if (o.post === 'yetakchi' && typeof o.tgChat === 'number') await kabinetBer(id).catch((e) => logError('kabinet-parol', e))
      // undan oldin berilgan koordinatorlik arizalari ham uning kabinetiga tushadi
      if (o.post === 'yetakchi') await arizalarniOtkaz().catch((e) => logError('ariza-otkazish', e))
    })
    await qayd('officers', id, 'Tasdiqlandi, guvohnoma berildi', o.certNo ?? undefined)
    refresh()
    return { ok: true, message: `Guvohnoma berildi: ${o.certNo}` }
  } catch (e) {
    logError('yetakchi-tasdiq', e)
    await db.execute(sql`UPDATE "officers" SET "status" = ${band.rows[0].status}::"enum_officers_status" WHERE "id" = ${id} AND "cert_no" IS NULL`).catch(() => {})
    return { ok: false, message: 'Guvohnomani berib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/**
 * Yetakchisi tasdiqlagan arizalarni birga tasdiqlash. Har biri `tasdiqla` dan o‘tadi: band o‘rin, takroriy guvohnoma va muddat
 * tekshiruvi to‘liq ishlaydi. Surati yo‘q yoki yetakchi tasdiqlamagan ariza o‘tkazib yuboriladi.
 */
export async function birgaTasdiqla(royxat: number[]): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  const l = [...new Set(ids(royxat))].slice(0, 25)
  if (!l.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const payload = await getPayloadClient()
  const xatolar: string[] = []
  let n = 0
  for (const id of l) {
    const o = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
    const r: R =
      !o || o.status !== 'yangi' || o.certNo ? { ok: false, message: 'allaqachon ko‘rib chiqilgan' }
      : o.leaderReview !== 'ha' ? { ok: false, message: 'OTT yetakchisi tasdiqlamagan' }
      : !o.photo ? { ok: false, message: 'surati yo‘q' }
      : await tasdiqla(id, o.appointedAt, vakolatOxiri(o.appointedAt), o.unit ?? '')
    if (r.ok) n++
    else xatolar.push(`${o?.name ?? `№ ${id}`}: ${r.message}`)
  }
  return { ok: xatolar.length === 0, message: [`${n} ta guvohnoma berildi`, ...(xatolar.length ? [`${xatolar.length} tasi qoldi. ${xatolar.slice(0, 3).join(' ')}`] : [])].join('. ') }
}

/** Arizani sababi bilan rad etish (guvohnoma berilgunga qadar). Berilgan guvohnoma bekor qilinadi. */
export async function radEt(id: number, sababIn: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const sabab = str(sababIn, 200).replace(/\s+/g, ' ').trim()
  if (sabab.length < 5) return { ok: false, message: 'Rad etish sababini yozing: u arizachiga yuboriladi.' }
  // bitta amal: shu payt guvohnoma berilgan bo‘lsa, ariza rad etilmaydi
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'rad', "updated_at" = now() WHERE "id" = ${id} AND "status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL RETURNING "post", "tg_chat_id"`)
  const o = r.rows[0] as { post: string; tg_chat_id: number | null } | undefined
  if (!o) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  await qayd('officers', id, 'Ariza rad etildi', sabab)
  const suhbat = o.tg_chat_id
  if (suhbat) after(() => xabarBer(suhbat, `${lavozim(o.post).t} guvohnomasi uchun arizangiz rad etildi.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nKamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`))
  refresh()
  return { ok: true, message: 'Ariza rad etildi' }
}

/** Yetakchi sahifaga qo‘ygan suratni olib tashlash: saytda yana guvohnomadagi rasmiy surat chiqadi */
export async function sahifaSuratiOlib(id: number): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const r = await (await drizzle()).execute(sql`UPDATE "officers" o SET "page_photo_id" = NULL, "updated_at" = now() FROM (SELECT "id", "page_photo_id" FROM "officers" WHERE "id" = ${id} FOR UPDATE) e WHERE o."id" = e."id" AND e."page_photo_id" IS NOT NULL RETURNING e."page_photo_id" AS eski`)
  if (!r.rows.length) return { ok: false, message: 'Bu yerda almashtirilgan surat yo‘q.' }
  await (await getPayloadClient()).delete({ collection: 'membership-photos', id: Number(r.rows[0].eski), overrideAccess: true }).catch((e) => logError('surat', e))
  refresh()
  return { ok: true, message: 'Surat olib tashlandi. Saytda rasmiy surat ko‘rinadi.' }
}

/** Guvohnomani bekor qilish yoki tiklash: QR tekshiruvida darhol ko‘rinadi */
export async function bekorQil(id: number, bekor: boolean): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (!isId(id) || typeof bekor !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  if (!bekor) {
    // tekshiruv va tiklash bitta qulf ostida: shu payt o‘ringa boshqa odam tasdiqlanib qolmaydi
    const t = await (await drizzle()).transaction(async (tx) => {
      const kim = await orinBand(tx, id)
      if (kim) return { kim, soni: 0 }
      const x = await tx.execute(sql`UPDATE "officers" SET "cert_revoked_at" = NULL, "updated_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' RETURNING "id"`)
      return { kim: null, soni: x.rows.length }
    })
    if (t.kim) return { ok: false, message: `Bu o‘rinda amaldagi guvohnoma bor: ${t.kim}. Avval uni bekor qiling.` }
    if (!t.soni) return { ok: false, message: 'Guvohnoma topilmadi.' }
  }
  const o = bekor
    ? (await payload.update({ collection: 'officers', where: { and: [{ id: { equals: id } }, { status: { equals: 'qabul' } }] }, data: { certRevokedAt: new Date().toISOString() }, depth: 0, overrideAccess: true })).docs[0]
    : await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!o) return { ok: false, message: 'Guvohnoma topilmadi.' }
  await qayd('officers', id, bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi')
  if (typeof o.tgChat === 'number') {
    const suhbat = o.tgChat
    const raqam = o.certNo
    after(async () => {
      if (!bekor) return void (await guvohnomaYubor(id, 'Guvohnomangiz qayta tiklandi.', 'rahbar'))
      if (raqam) await guvohnomaOchir(suhbat, raqam)
      await xabarBer(suhbat, `${raqam}-raqamli guvohnomangiz bekor qilindi. Savolingiz bo‘lsa, shu yerga yozing.`)
    })
  }
  refresh()
  return { ok: true, message: bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi' }
}

/** Yetakchi kabinetiga yangi login-parol: eskisi bekor bo‘ladi */
export async function kabinetParol(id: number): Promise<R & { kirish?: Kirish }> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (await telegramSessiya()) return BRAUZER
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const kirish = await kabinetBer(id)
    if (!kirish) return { ok: false, message: 'Kabinet faqat amaldagi yoshlar yetakchisiga ochiladi.' }
    ;(await getPayloadClient()).logger.info(`[yetakchilar] kabinet paroli yangilandi: xodim #${user.id}, yetakchi #${id}`)
    await qayd('officers', id, 'Kabinetga yangi parol berildi')
    refresh()
    return { ok: true, message: kirish.telegram ? 'Yangi parol yetakchining Telegramiga yuborildi' : 'Yangi parol yaratildi. Uni yetakchiga o‘zingiz yetkazing.', kirish }
  } catch (e) {
    logError('kabinet-parol', e)
    return { ok: false, message: 'Parol yaratib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Yetakchi kabinetining hozirgi login-paroli: faqat administrator so‘raganda ochiladi, har ochish jurnalga yoziladi */
export async function kabinetKorsat(id: number): Promise<R & { kirish?: Kirish }> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (await telegramSessiya()) return BRAUZER
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  const o = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  const parol = och(o?.kabinetSecret, `officer:${id}`)
  if (!o?.certNo || !parol) return { ok: false, message: 'Parol topilmadi. Yangi parol yarating.' }
  payload.logger.info(`[yetakchilar] kabinet paroli ko‘rildi: xodim #${user.id}, yetakchi #${id}`)
  await qayd('officers', id, 'Kabinet login va paroli ko‘rildi')
  return { ok: true, message: 'Login va parol ko‘rsatildi', kirish: { login: o.certNo, parol, manzil: `${SITE}/uz/yetakchi`, telegram: false } }
}
