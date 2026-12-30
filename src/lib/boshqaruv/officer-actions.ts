'use server'

import { sql } from '@payloadcms/db-postgres'

import { kabinetBer, type Kirish } from '@/lib/guvohnoma/kabinet'
import { rahbarMuddati } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { och } from '@/lib/maxfiy'
import { SITE } from '@/lib/seo'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { ids, isId } from './guard'
import { ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'
import { koordinatorligi, koordinatormi, koordinatorQulfi } from '@/lib/yetakchi/bitta'
import { orinBand, radYadro, tasdiqlaYadro } from '@/lib/guvohnoma/rahbar-qaror'
import { kabinetMenyusi, menyuTikla } from '@/lib/tgchat/yetakchim'
import { azolikMuddatiniMosla } from '@/lib/guvohnoma/saylangan'

type R = { ok: boolean; message: string }
const BRAUZER: R = { ok: false, message: 'Yetakchi parolini ko‘rish va yangilash uchun panelga brauzerda parol bilan kiring.' }
const ruxsat = async (): Promise<R> => ({ ok: false, message: await ruxsatYoq('Bu amal faqat administratorga ruxsat etilgan.') })

// OTT boshlang‘ich tashkiloti yoshlar kengashi sahifalari: tarkib o‘zgarishi bilan yangilanadi
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'

const refresh = () => {
  revalidatePath(KENGASH, 'page')
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

/** Arizani tasdiqlash: raqam beriladi, guvohnoma ochiladi va Telegramga yuboriladi */
export async function tasdiqla(id: number, sana: string, muddat: string, korilgan: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  const r = await tasdiqlaYadro(user, after, id, sana, muddat, korilgan)
  if (r.ok) refresh()
  return r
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
      : await tasdiqla(id, o.appointedAt, rahbarMuddati(o.post, o.appointedAt), o.unit ?? '')
    if (r.ok) n++
    else xatolar.push(`${o?.name ?? `№ ${id}`}: ${r.message}`)
  }
  return { ok: xatolar.length === 0, message: [`${n} ta guvohnoma berildi`, ...(xatolar.length ? [`${xatolar.length} tasi qoldi. ${xatolar.slice(0, 3).join(' ')}`] : [])].join('. ') }
}

/** Arizani sababi bilan rad etish (guvohnoma berilgunga qadar). Berilgan guvohnoma bekor qilinadi. */
export async function radEt(id: number, sabab: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  const r = await radYadro(user, after, id, sabab)
  if (r.ok) refresh()
  return r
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
      if (kim) return { kim, bor: null, soni: 0 }
      const e = (await tx.execute(sql`SELECT "post"::text AS post, "tg_chat_id" AS chat, "phone" FROM "officers" WHERE "id" = ${id}`)).rows[0] as { post: string; chat: number | null; phone: string | null } | undefined
      if (e && koordinatormi(e.post)) await koordinatorQulfi(tx)
      const bor = e && koordinatormi(e.post) ? await koordinatorligi({ chat: e.chat, phone: e.phone, bundan: id }, 'amalda', { tx }) : null
      if (bor) return { kim: null, bor, soni: 0 }
      const x = await tx.execute(sql`UPDATE "officers" SET "cert_revoked_at" = NULL, "updated_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' RETURNING "id"`)
      return { kim: null, bor: null, soni: x.rows.length }
    })
    if (t.kim) return { ok: false, message: `Bu OTTda amaldagi yetakchi bor: ${t.kim}. Avval uning guvohnomasini bekor qiling.` }
    if (t.bor) return { ok: false, message: `Bu odamda boshqa koordinator guvohnomasi bor: ${t.bor.certNo}, ${t.bor.unit}. Bir vaqtda bitta koordinatorlik mumkin.` }
    if (!t.soni) return { ok: false, message: 'Guvohnoma topilmadi.' }
  }
  const o = bekor
    ? (await payload.update({ collection: 'officers', where: { and: [{ id: { equals: id } }, { status: { equals: 'qabul' } }] }, data: { certRevokedAt: new Date().toISOString() }, depth: 0, overrideAccess: true })).docs[0]
    : await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!o) return { ok: false, message: 'Guvohnoma topilmadi.' }
  await azolikMuddatiniMosla(o.tgChat)
  await qayd('officers', id, bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi')
  if (typeof o.tgChat === 'number') {
    const suhbat = o.tgChat
    const raqam = o.certNo
    after(async () => {
      if (o.post === 'yetakchi') {
        const c = await payload.findByID({ collection: 'tg-chats', id: suhbat, depth: 0, overrideAccess: true, disableErrors: true })
        if (c) await (bekor ? menyuTikla : kabinetMenyusi)(c.chatId)
      }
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
