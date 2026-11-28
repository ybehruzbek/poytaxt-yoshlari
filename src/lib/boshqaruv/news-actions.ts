'use server'

import { revalidatePath } from 'next/cache'
import { sendNewsToChannel, tgPostEnabled, updateChannelPost } from '@/lib/tg/post'
import { ValidationError } from 'payload'

import type { News } from '@/payload-types'

import { getPayloadClient, getUser } from './auth'
import { ids as toIds, isId } from './guard'
import { slugifyUz } from '@/lib/slugify'

/** Shakldan keladigan maʼlumot (faqat uz tili; ruşça/inglizça tarjima keyinroq) */
export type NewsInput = {
  title: string
  slug: string
  generateSlug: boolean
  category: News['category']
  kind: News['kind']
  publishedAt: string
  eventDate: string | null
  eventPlace: string
  image: number | null
  imageCaption: string
  excerpt: string
  content: News['content']
  gallery: number[]
  author: number | null
  tags: string[]
  source: string
  tgSend: boolean
  tgText: string
}

/** Telegram kanalga yuborish natijasi (saqlash bilan birga yoki alohida tugma) */
export type TgOutcome = { ok: true; url: string | null; sentAt: string } | { ok: false; message: string }

export type SaveResult =
  | { ok: true; id: number; status: 'draft' | 'published'; updatedAt: string; tg?: TgOutcome }
  | { ok: false; message: string; fields?: Record<string, string> }

const LABELS: Record<string, string> = {
  title: 'Sarlavha',
  slug: 'Sahifa manzili',
  excerpt: 'Qisqa matn',
  image: 'Asosiy rasm',
  publishedAt: 'Sana',
  source: 'Manba havolasi',
  category: 'Turkum',
  kind: 'Turi',
}

const canEdit = (role?: string) => role === 'admin' || role === 'muharrir'

function fromError(e: unknown): SaveResult {
  if (e instanceof ValidationError) {
    const fields: Record<string, string> = {}
    for (const er of e.data.errors) fields[er.path] = er.message
    const names = Object.keys(fields).map((k) => LABELS[k] ?? k)
    return { ok: false, message: `Tekshiring: ${names.join(', ')}`, fields }
  }
  const msg = e instanceof Error ? e.message : ''
  if (/unique|duplicate|already/i.test(msg)) return { ok: false, message: 'Bunday sahifa manzili band. Boshqa manzil yozing.', fields: { slug: 'Band' } }
  return { ok: false, message: 'Saqlab bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
}

/**
 * Saqlaş: `draft` — qoralama (saytda körinmaydi, eʼlon qilingan nusxa özgarmaydi), `publish` — saytga çiqadi.
 * Payload'ning ruxsatlari, imlo hook'lari va versiyalar tarixi işlaydi (user bilan, overrideAccess: false).
 */
export async function saveNews(id: number | null, input: NewsInput, mode: 'draft' | 'publish'): Promise<SaveResult> {
  if ((id !== null && !isId(id)) || !input || typeof input !== 'object') return { ok: false, message: 'Noto‘g‘ri so‘ro‘v.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()

  const data = {
    title: input.title.trim(),
    generateSlug: input.generateSlug,
    // Payload slug'ni beforeChange'da yasaydi, “majburiy” tekshiruvi esa undan oldin ishlaydi —
    // shuning uchun yangi yangilikda manzil sarlavhadan shu yerda yasaladi (aks holda yaratib bo'lmaydi)
    ...(input.generateSlug ? (id ? {} : { slug: slugifyUz(input.title.trim()) }) : { slug: input.slug.trim() }),
    category: input.category,
    kind: input.kind,
    publishedAt: input.publishedAt,
    eventDate: input.kind === 'tadbir' ? input.eventDate : null,
    eventPlace: input.kind === 'tadbir' ? input.eventPlace.trim() : null,
    image: input.image ?? undefined,
    imageCaption: input.imageCaption.trim(),
    excerpt: input.excerpt.trim(),
    content: input.content,
    gallery: input.gallery,
    author: input.author,
    tags: input.tags.map((t) => t.trim()).filter(Boolean),
    source: input.source.trim() || null,
    tgSend: Boolean(input.tgSend),
    tgText: (input.tgText ?? '').trim() || null,
    _status: mode === 'publish' ? ('published' as const) : ('draft' as const),
  }

  try {
    const doc = id
      ? await payload.update({ collection: 'news', id, data, draft: mode === 'draft', locale: 'uz', user, overrideAccess: false })
      : await payload.create({ collection: 'news', data: data as never, draft: mode === 'draft', locale: 'uz', user, overrideAccess: false })
    // e'lon qilinganda — kanalga (belgilangan, hali yuborilmagan va sanasi kelgan bo'lsa; kelajakdagisini taymer yuboradi)
    let tg: TgOutcome | undefined
    if (mode === 'publish' && doc.tgSend && !doc.tgSentAt && !doc.tgId && new Date(doc.publishedAt ?? 0).getTime() <= Date.now() + 60_000 && tgPostEnabled()) {
      const r = await sendNewsToChannel(payload, doc.id)
      tg = r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString() } : { ok: false, message: r.message }
    }
    revalidatePath('/boshqaruv/yangiliklar')
    revalidatePath('/boshqaruv')
    return { ok: true, id: doc.id, status: doc._status ?? 'draft', updatedAt: doc.updatedAt, tg }
  } catch (e) {
    return fromError(e)
  }
}

/** Saytdan oliş: eʼlon qilingan yangilik qoralamaga qaytadi */
export async function unpublishNews(idsIn: number[]): Promise<{ ok: boolean; message: string }> {
  const ids = toIds(idsIn)
  if (!ids.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  let n = 0
  for (const id of ids) {
    try {
      await payload.update({ collection: 'news', id, data: { _status: 'draft' }, locale: 'uz', user, overrideAccess: false })
      n++
    } catch {}
  }
  revalidatePath('/boshqaruv/yangiliklar')
  revalidatePath('/boshqaruv')
  return { ok: n === ids.length, message: `${n} ta yangilik saytdan olindi` }
}

/** Eʼlon qiliş (röyxatdan bir neçtasini birdan) */
export async function publishNews(idsIn: number[]): Promise<{ ok: boolean; message: string }> {
  const ids = toIds(idsIn)
  if (!ids.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const payload = await getPayloadClient()
  let n = 0
  for (const id of ids) {
    try {
      await payload.update({ collection: 'news', id, data: { _status: 'published' }, locale: 'uz', user, overrideAccess: false })
      n++
    } catch {}
  }
  revalidatePath('/boshqaruv/yangiliklar')
  revalidatePath('/boshqaruv')
  return { ok: n === ids.length, message: n === ids.length ? `${n} ta yangilik e’lon qilindi` : `${n} / ${ids.length} ta e’lon qilindi — qolganlarida majburiy maydon to‘ldirilmagan` }
}

/** Öçiriş — faqat administrator (Payload ruxsati ham şuni talab qiladi) */
export async function deleteNews(idsIn: number[]): Promise<{ ok: boolean; message: string }> {
  const ids = toIds(idsIn)
  if (!ids.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const user = await getUser()
  if (!user || user.role !== 'admin') return { ok: false, message: 'O‘chirish faqat administratorga ruxsat etilgan.' }
  const payload = await getPayloadClient()
  let n = 0
  for (const id of ids) {
    try {
      await payload.delete({ collection: 'news', id, user, overrideAccess: false })
      n++
    } catch {}
  }
  revalidatePath('/boshqaruv/yangiliklar')
  revalidatePath('/boshqaruv')
  return { ok: n === ids.length, message: `${n} ta yangilik o‘chirildi` }
}

/** Kanalga qo'lda yuborish yoki qayta urinish (“Telegram kanal” kartochkasidagi tugma) */
export async function sendNewsTelegram(id: number): Promise<TgOutcome> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const r = await sendNewsToChannel(await getPayloadClient(), id)
  revalidatePath('/boshqaruv/yangiliklar')
  return r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString() } : { ok: false, message: r.message }
}

/** Tahrirdan keyin kanaldagi post matnini yangilash */
export async function updateNewsTelegram(id: number): Promise<TgOutcome> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: 'Bu amal uchun ruxsat yo‘q.' }
  const r = await updateChannelPost(await getPayloadClient(), id)
  return r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString() } : { ok: false, message: r.message }
}
