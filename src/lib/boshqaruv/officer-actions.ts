'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, sanaTogri, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { yangiRaqam } from '@/lib/guvohnoma/raqam'
import { logError } from '@/lib/log-error'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'

type R = { ok: boolean; message: string }
const RUXSAT: R = { ok: false, message: 'Bu amal faqat administratorga ruxsat etilgan.' }

const refresh = () => {
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

/** Arizani tasdiqlash: raqam beriladi, guvohnoma ochiladi va Telegramga yuboriladi */
export async function tasdiqla(id: number, sanaIn: string, muddatIn: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return RUXSAT
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const [sana, muddat, bugun] = [str(sanaIn, 10), str(muddatIn, 10), bugunSana()]
  if (!sanaTogri(sana) || sana > bugun) return { ok: false, message: 'Saylangan yoki tayinlangan sanani to‘g‘ri kiriting.' }
  if (!sanaTogri(muddat) || muddat <= bugun) return { ok: false, message: 'Amal qilish muddati bugungi kundan keyin bo‘lishi kerak.' }
  if (muddat > vakolatOxiri(sana)) return { ok: false, message: 'Amal qilish muddati saylangan yoki tayinlangan sanadan boshlab 2,5 yildan oshmaydi.' }
  const payload = await getPayloadClient()
  const db = await drizzle()
  const a = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (typeof a?.tgChat === 'number') {
    const bor = (await payload.find({ collection: 'officers', where: { and: [{ id: { not_equals: id } }, { tgChat: { equals: a.tgChat } }, { post: { equals: a.post } }, { status: { equals: 'qabul' } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs.find((o) => o.certNo && guvohnomaHolati(o, bugun) === 'haqiqiy')
    if (bor) return { ok: false, message: `Bu odamda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${bor.certNo}. Avval uni bekor qiling yoki bu arizani rad eting.` }
  }
  // bitta amal bilan band qilinadi: tugma ikki marta bosilsa ham bitta raqam beriladi
  const band = await db.execute(sql`UPDATE "officers" o SET "status" = 'qabul' FROM (SELECT "id", "status" FROM "officers" WHERE "id" = ${id} FOR UPDATE) e
    WHERE o."id" = e."id" AND e."status" <> 'qabul' AND o."cert_no" IS NULL RETURNING e."status"`)
  if (!band.rows.length) return { ok: false, message: 'Bu ariza bo‘yicha guvohnoma allaqachon berilgan yoki ariza topilmadi.' }
  try {
    const o = await payload.update({
      collection: 'officers',
      id,
      data: { appointedAt: sana, certNo: await yangiRaqam(payload, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: muddat, certRevokedAt: null },
      depth: 0,
      overrideAccess: true,
    })
    after(() => guvohnomaYubor(id, `Arizangiz tasdiqlandi. ${lavozim(o.post).bosh} tayyor.`, 'rahbar'))
    refresh()
    return { ok: true, message: `Guvohnoma berildi: ${o.certNo}` }
  } catch (e) {
    logError('yetakchi-tasdiq', e)
    await db.execute(sql`UPDATE "officers" SET "status" = ${band.rows[0].status}::"enum_officers_status" WHERE "id" = ${id} AND "cert_no" IS NULL`).catch(() => {})
    return { ok: false, message: 'Guvohnomani berib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Arizani sababi bilan rad etish (guvohnoma berilgunga qadar). Berilgan guvohnoma bekor qilinadi. */
export async function radEt(id: number, sababIn: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return RUXSAT
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const sabab = str(sababIn, 200).replace(/\s+/g, ' ').trim()
  if (sabab.length < 5) return { ok: false, message: 'Rad etish sababini yozing: u arizachiga yuboriladi.' }
  // bitta amal: shu payt guvohnoma berilgan bo‘lsa, ariza rad etilmaydi
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'rad', "updated_at" = now() WHERE "id" = ${id} AND "status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL RETURNING "post", "tg_chat_id"`)
  const o = r.rows[0] as { post: string; tg_chat_id: number | null } | undefined
  if (!o) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  const suhbat = o.tg_chat_id
  if (suhbat) after(() => xabarBer(suhbat, `${lavozim(o.post).t} guvohnomasi uchun arizangiz rad etildi.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nKamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`))
  refresh()
  return { ok: true, message: 'Ariza rad etildi' }
}

/** Guvohnomani bekor qilish yoki tiklash: QR tekshiruvida darhol ko‘rinadi */
export async function bekorQil(id: number, bekor: boolean): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return RUXSAT
  if (!isId(id) || typeof bekor !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const payload = await getPayloadClient()
  const r = await payload.update({ collection: 'officers', where: { and: [{ id: { equals: id } }, { status: { equals: 'qabul' } }] }, data: { certRevokedAt: bekor ? new Date().toISOString() : null }, depth: 0, overrideAccess: true })
  const o = r.docs[0]
  if (!o) return { ok: false, message: 'Guvohnoma topilmadi.' }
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
