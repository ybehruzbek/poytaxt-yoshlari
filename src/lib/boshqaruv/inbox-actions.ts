'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import type { Payload, Where } from 'payload'

import { darajaNomi, isDaraja } from '@/lib/guvohnoma/daraja'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { isBand, isJins } from '@/lib/shaxs'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { volBekorXabari, volBer, VOL_TABRIK, volSora, volYubor } from '@/lib/guvohnoma/volontyor'
import { volontyorgaXabar } from '@/lib/tgchat/volontyor'

import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { kindBySlug } from './inbox-config'

type R = { ok: boolean; message: string }

/** Kiruvçi xabarlar bilan faqat admin va operator işlaydi (Payload ruxsatlari ham şuni talab qiladi) */
async function staff() {
  const user = await getUser()
  return user && (user.role === 'admin' || user.role === 'operator') ? user : null
}

const refresh = () => {
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

export async function setInboxStatus(slug: string, id: number, status: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘ro‘v.' }
  const user = await staff()
  const kind = kindBySlug(slug)
  // yetakchi va koordinatorlar holati faqat tasdiqlash amallari orqali o‘zgaradi (officer-actions.ts)
  if (!user || !kind || kind.slug === 'officers' || kind.slug === 'level-requests') return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const st = kind.statuses.find((s) => s.v === status)
  if (!st) return { ok: false, message: 'Noto‘g‘ri holat.' }
  const payload = await getPayloadClient()
  try {
    // “Tekshirish kerak” holati faqat qaror tugmalari bilan yopiladi (takror-actions.ts)
    if (kind.slug === 'memberships') {
      const m = await payload.findByID({ collection: 'memberships', id, depth: 0, user, overrideAccess: false })
      if (status === 'tekshir' || m.status === 'tekshir') return { ok: false, message: 'Bu arizada “O‘sha odam” yoki “Boshqa odam” tugmasini tanlang.' }
    }
    if (kind.slug === 'achievements') {
      // rad etish sababsiz bo‘lmaydi: u alohida amal bilan yuboriladi (yutuq-actions.ts)
      if (status === 'rad') return { ok: false, message: 'Rad etish uchun pastdagi ro‘yxatdan sababini tanlang.' }
      const y = await payload.findByID({ collection: 'achievements', id, depth: 0, user, overrideAccess: false })
      if (status === 'qabul' && !y.file && !y.link) return { ok: false, message: 'Hujjat yoki havola biriktirilmagan. Dalilsiz ma’lumot tasdiqlanmaydi.' }
      await payload.update({ collection: 'achievements', id, data: { status: status as 'yangi', reason: null, decidedAt: status === 'qabul' ? new Date().toISOString() : null }, user, overrideAccess: false })
      if (status === 'qabul' && y.status !== 'qabul') after(() => xabarBer(y.chat as number, `Kengash tasdiqladi: ${y.title}.\n\nEndi u kabinetingizda va portfolioda “Tasdiqlangan” belgisi bilan ko‘rinadi.`, [{ text: 'Kabinet', url: `${SITE}/uz/kabinet/yutuqlarim` }]))
      refresh()
      return { ok: true, message: `Holat: ${st.t}` }
    }
    const oldin = kind.slug === 'volunteers' && status !== 'qabul' ? await payload.findByID({ collection: 'volunteers', id, depth: 0, user, overrideAccess: false }) : null
    await payload.update({ collection: kind.slug, id, data: { status } as never, user, overrideAccess: false })
    // qabul qilingan volontyorga xabar va yopiq guruh havolasi bir marta boradi
    const x = kind.slug === 'volunteers' && status === 'qabul' ? await volontyorgaXabar(id).catch(() => null) : null
    let guv = ''
    if (kind.slug === 'volunteers' && status === 'qabul') {
      // ma’lumoti to‘liq bo‘lsa, guvohnoma darhol beriladi; eski shakldagi arizada yetishmayotgani so‘raladi
      const v = await birmaBir(() => volBer(payload, id))
      if (v) after(() => volYubor(v, VOL_TABRIK))
      else {
        const e = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true })
        if (e.tgChat) after(() => volSora(payload, e))
      }
      guv = v ? ` Guvohnoma berildi: ${v.certNo}` : ''
    }
    // ro‘yxatdan chiqarilgan volontyorning guvohnomasi ham kuchini yo‘qotadi
    if (oldin?.status === 'qabul' && oldin.certNo && !oldin.certRevokedAt) {
      await payload.update({ collection: 'volunteers', id, data: { certRevokedAt: new Date().toISOString() }, overrideAccess: true })
      after(() => volBekorXabari(oldin))
    }
    refresh()
    // guruhga kirib ulgurgan bo‘lishi mumkin: bot odamni o‘zi chiqarmaydi, xodim ogohlantiriladi
    if (oldin?.status === 'qabul' && oldin.invitedAt) return { ok: true, message: `Holat: ${st.t}. Guruh havolasi avval yuborilgan: zarur bo‘lsa, uni Telegram guruhidan o‘zingiz chiqaring` }
    return { ok: true, message: `Holat: ${st.t}${x ? `. ${x.message}` : ''}${guv}` }
  } catch {
    return { ok: false, message: 'Holatni o‘zgartirib bo‘lmadi.' }
  }
}

/** Jinsi yoki bandligini xodim belgilaydi; bo‘sh qiymat — “ko‘rsatilmagan” */
export async function shaxsBelgila(slug: string, id: number, maydon: 'gender' | 'band', v: string): Promise<R> {
  const user = await staff()
  if (!user || (slug !== 'memberships' && slug !== 'volunteers')) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const data = maydon === 'gender' && (v === '' || isJins(v)) ? { gender: v || null } : maydon === 'band' && (v === '' || isBand(v)) ? { band: v || null } : null
  if (!isId(id) || !data) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    await (await getPayloadClient()).update({ collection: slug, id, data: data as never, user, overrideAccess: false })
    refresh()
    return { ok: true, message: 'Saqlandi' }
  } catch {
    return { ok: false, message: 'Saqlab bo‘lmadi.' }
  }
}

export async function saveInboxNote(slug: string, id: number, noteIn: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘ro‘v.' }
  const note = str(noteIn, 5000)
  const user = await staff()
  const kind = kindBySlug(slug)
  if (!user || !kind || kind.slug === 'text-errors') return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  try {
    // bosqich arizalarini tashqaridan o‘zgartirib bo‘lmaydi, shuning uchun xodimligi yuqorida tekshirilgan yozuv server nomidan saqlanadi
    await payload.update({ collection: kind.slug, id, data: { note: note.slice(0, 5000) } as never, user, overrideAccess: kind.slug === 'level-requests' })
    refresh()
    return { ok: true, message: 'Izoh saqlandi' }
  } catch {
    return { ok: false, message: 'Izohni saqlab bo‘lmadi.' }
  }
}

async function bosqichArizalariniOchir(payload: Payload, where: Where) {
  const r = await payload.find({ collection: 'level-requests', where, limit: 100, depth: 0, pagination: false, overrideAccess: true })
  for (const q of r.docs) {
    await payload.delete({ collection: 'level-requests', id: q.id, overrideAccess: true })
    for (const f of q.files ?? []) if (typeof f === 'number') await payload.delete({ collection: 'appeal-files', id: f, overrideAccess: true }).catch((e) => logError('bosqich-fayl', e))
  }
}

/** Öçiriş — faqat administrator; murojaat bilan birga unga biriktirilgan maxfiy fayl ham öçiriladi */
export async function deleteInboxItem(slug: string, id: number): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘ro‘v.' }
  const user = await getUser()
  const kind = kindBySlug(slug)
  if (!user || user.role !== 'admin' || !kind) return { ok: false, message: 'O‘chirish faqat administratorga ruxsat etilgan.' }
  const payload = await getPayloadClient()
  try {
    // a’zo o‘chirilsa, uning bosqich arizalari ham dalil fayllari bilan o‘chadi
    if (kind.slug === 'memberships' || kind.slug === 'level-requests') await bosqichArizalariniOchir(payload, kind.slug === 'memberships' ? { member: { equals: id } } : { id: { equals: id } })
    if (kind.slug === 'level-requests') {
      refresh()
      return { ok: true, message: 'O‘chirildi' }
    }
    const doc = await payload.delete({ collection: kind.slug, id, depth: 0, user, overrideAccess: false })
    const file = (doc as { file?: number | null }).file
    if ((kind.slug === 'appeals' || kind.slug === 'achievements') && typeof file === 'number') {
      await payload.delete({ collection: 'appeal-files', id: file, user, overrideAccess: false }).catch(() => null)
    }
    const photo = (doc as { photo?: number | null }).photo
    if ((kind.slug === 'memberships' || kind.slug === 'officers' || kind.slug === 'volunteers') && typeof photo === 'number') {
      await payload.delete({ collection: 'membership-photos', id: photo, user, overrideAccess: false }).catch(() => null)
    }
    refresh()
    return { ok: true, message: 'O‘chirildi' }
  } catch {
    return { ok: false, message: 'O‘chirib bo‘lmadi.' }
  }
}

/** A’zolik bosqichi (A’zo → Faol → Tashabbuskor → Peshqadam): guvohnoma shu bosqich rangida chiqadi, raqami o‘zgarmaydi. Faqat administrator. */
export async function setMemberLevel(id: number, level: string): Promise<R> {
  if (!isId(id) || !isDaraja(level)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (user?.role !== 'admin') return { ok: false, message: 'A’zolik bosqichini faqat administrator o‘zgartiradi.' }
  try {
    // shu bosqich allaqachon berilgan bo‘lsa, guvohnoma qayta yuborilmaydi (tugma ikki marta bosilganda ham)
    const r = await (await drizzle()).execute(sql`UPDATE "memberships" SET "level" = ${level}::"enum_memberships_level", "updated_at" = now() WHERE "id" = ${id} AND "cert_no" IS NOT NULL AND "level"::text IS DISTINCT FROM ${level} RETURNING "id"`)
    if (!r.rows.length) return { ok: false, message: `A’zo allaqachon shu bosqichda: ${darajaNomi(level)}` }
    after(() => guvohnomaYubor(id, `A’zolik bosqichingiz: ${darajaNomi(level)}. Yangilangan guvohnomangizni yuboramiz.`))
    refresh()
    return { ok: true, message: `Bosqich berildi: ${darajaNomi(level)}. Guvohnoma a’zoga yuborilmoqda` }
  } catch {
    return { ok: false, message: 'Bosqichni o‘zgartirib bo‘lmadi.' }
  }
}

/** Talabga mos bo‘lmagan surat olib tashlanadi: guvohnoma suratsiz qoladi, a’zoga yangi surat yuklash havolasi boradi */
export async function suratniRadEt(id: number): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (!user) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  try {
    const eski = await payload.findByID({ collection: 'memberships', id, depth: 0, user, overrideAccess: false })
    if (typeof eski.photo !== 'number') return { ok: false, message: 'Bu guvohnomada surat yo‘q.' }
    await payload.update({ collection: 'memberships', id, data: { photo: null }, user, overrideAccess: false })
    await payload.delete({ collection: 'membership-photos', id: eski.photo, overrideAccess: true }).catch((e) => logError('surat', e))
    const suhbat = eski.tgChat
    if (typeof suhbat === 'number')
      after(() =>
        xabarBer(
          suhbat,
          `Guvohnomangizdagi surat hujjat talabiga mos emas, shu sababli olib tashlandi. Guvohnomangiz amal qiladi, lekin hozircha suratsiz.\n\nYangi suratni guvohnoma sahifangizda yuklang: ${SITE}/uz/guvohnoma/${eski.certToken}\n\nTalab: 3×4 hujjat surati, fon oq, yuz to‘g‘ridan va yirik tushgan bo‘lsin. Rasmiy kiyim tavsiya etiladi.`,
        ),
      )
    refresh()
    return { ok: true, message: typeof suhbat === 'number' ? 'Surat olib tashlandi, a’zoga xabar yuborildi' : 'Surat olib tashlandi. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering' }
  } catch (e) {
    logError('surat', e)
    return { ok: false, message: 'Suratni olib tashlab bo‘lmadi.' }
  }
}

/**
 * Guvohnomani bekor qilish yoki tiklash: QR tekshiruvida darhol ko‘rinadi, bekor qilingani egasining botidan ham olib tashlanadi.
 * `qayta` — ma’lumoti xato bo‘lgani uchun bekor qilinadi: egasi arizani qayta to‘ldirib, yangisini darhol oladi.
 */
export async function setCertRevoked(id: number, bekor: boolean, qayta = false): Promise<R> {
  if (!isId(id) || typeof bekor !== 'boolean' || typeof qayta !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (!user) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  try {
    if (!bekor) {
      const e = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true })
      const chat = typeof e.tgChat === 'number' ? e.tgChat : null
      const yangi = chat && (await payload.find({ collection: 'memberships', where: { and: [{ id: { not_equals: id } }, { tgChat: { equals: chat } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
      if (yangi) return { ok: false, message: `Bu a’zo yangi guvohnoma olgan: ${yangi.certNo}. Bitta odamda ikkita guvohnoma bo‘lmaydi.` }
    }
    const m = await payload.update({ collection: 'memberships', id, data: { certRevokedAt: bekor ? new Date().toISOString() : null, certReissue: bekor && qayta }, depth: 0, user, overrideAccess: false })
    const suhbat = typeof m.tgChat === 'number' ? m.tgChat : null
    if (suhbat && m.certNo) {
      const raqam = m.certNo
      after(async () => {
        if (!bekor) return void (await guvohnomaYubor(id, 'Guvohnomangiz qayta tiklandi.'))
        await guvohnomaOchir(suhbat, raqam)
        await (qayta
          ? xabarBer(suhbat, `${raqam}-raqamli guvohnomangiz bekor qilindi. Siz yangi guvohnoma olishingiz mumkin.\n\nBuning uchun arizani qayta to‘ldiring, ma’lumotlaringizni to‘g‘ri yozing va shu Telegram hisobingizni tasdiqlang. Yangi guvohnomangiz shu yerga keladi.\n\nAriza: ${SITE}/uz/boglanish/azo-bolish`)
          : xabarBer(suhbat, `${raqam}-raqamli guvohnomangiz bekor qilindi. Savolingiz bo‘lsa, shu yerga yozing.`))
      })
    }
    refresh()
    const xabar = suhbat ? '. A’zoga xabar yuborildi, guvohnoma botdan olib tashlanmoqda' : '. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering'
    return { ok: true, message: bekor ? `Guvohnoma bekor qilindi${xabar}` : 'Guvohnoma tiklandi' }
  } catch {
    return { ok: false, message: 'Amalni bajarib bo‘lmadi.' }
  }
}
