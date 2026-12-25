'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { darajaNomi, isDaraja } from '@/lib/guvohnoma/daraja'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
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
  if (!user || !kind || kind.slug === 'officers') return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const st = kind.statuses.find((s) => s.v === status)
  if (!st) return { ok: false, message: 'Noto‘g‘ri holat.' }
  const payload = await getPayloadClient()
  try {
    await payload.update({ collection: kind.slug, id, data: { status } as never, user, overrideAccess: false })
    // qabul qilingan volontyorga xabar va yopiq guruh havolasi bir marta boradi
    const x = kind.slug === 'volunteers' && status === 'qabul' ? await volontyorgaXabar(id).catch(() => null) : null
    refresh()
    return { ok: true, message: `Holat: ${st.t}${x ? `. ${x.message}` : ''}` }
  } catch {
    return { ok: false, message: 'Holatni o‘zgartirib bo‘lmadi.' }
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
    await payload.update({ collection: kind.slug, id, data: { note: note.slice(0, 5000) } as never, user, overrideAccess: false })
    refresh()
    return { ok: true, message: 'Izoh saqlandi' }
  } catch {
    return { ok: false, message: 'Izohni saqlab bo‘lmadi.' }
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
    const doc = await payload.delete({ collection: kind.slug, id, depth: 0, user, overrideAccess: false })
    const file = (doc as { file?: number | null }).file
    if (kind.slug === 'appeals' && typeof file === 'number') {
      await payload.delete({ collection: 'appeal-files', id: file, user, overrideAccess: false }).catch(() => null)
    }
    const photo = (doc as { photo?: number | null }).photo
    if ((kind.slug === 'memberships' || kind.slug === 'officers') && typeof photo === 'number') {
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
  const payload = await getPayloadClient()
  try {
    await payload.update({ collection: 'memberships', id, data: { level }, user, overrideAccess: false })
    after(() => guvohnomaYubor(id, `A’zolik bosqichingiz: ${darajaNomi(level)}. Yangilangan guvohnomangizni yuboramiz.`))
    refresh()
    return { ok: true, message: `Bosqich: ${darajaNomi(level)}` }
  } catch {
    return { ok: false, message: 'Bosqichni o‘zgartirib bo‘lmadi.' }
  }
}

/** Guvohnomani bekor qilish yoki tiklash: QR tekshiruvida darhol ko‘rinadi */
export async function setCertRevoked(id: number, bekor: boolean): Promise<R> {
  if (!isId(id) || typeof bekor !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (!user) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  try {
    const m = await payload.update({ collection: 'memberships', id, data: { certRevokedAt: bekor ? new Date().toISOString() : null }, depth: 0, user, overrideAccess: false })
    if (typeof m.tgChat === 'number') {
      const suhbat = m.tgChat
      after(() => xabarBer(suhbat, bekor ? `${m.certNo}-raqamli guvohnomangiz bekor qilindi. Savolingiz bo‘lsa, shu yerga yozing.` : `${m.certNo}-raqamli guvohnomangiz qayta tiklandi.`))
    }
    refresh()
    return { ok: true, message: bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi' }
  } catch {
    return { ok: false, message: 'Amalni bajarib bo‘lmadi.' }
  }
}
