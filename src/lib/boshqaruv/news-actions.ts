'use server'

import { revalidatePath } from 'next/cache'
import { sendNewsToChannel, tgPostEnabled, updateChannelPost } from '@/lib/tg/post'
import { type Payload, ValidationError } from 'payload'

import { logError } from '@/lib/log-error'
import { elonHuquqi } from '@/lib/material/oqim'
import type { News, User } from '@/payload-types'

import { getPayloadClient, getUser } from './auth'
import { boshSlug, eskirgan } from './docs'
import { ids as toIds, isId } from './guard'
import { slugifyUz } from '@/lib/slugify'
import { parolsiz, ruxsatYoq } from './ruxsat'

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

/** Telegram kanalga yuborish natijasi (saqlash bilan birga yoki alohida tugma). `updatedAt` — yuborilgach yozuv ham yangilanadi */
export type TgOutcome = { ok: true; url: string | null; sentAt: string; updatedAt?: string } | { ok: false; message: string }

export type SaveResult =
  | { ok: true; id: number; status: 'draft' | 'published'; updatedAt: string; tg?: TgOutcome }
  | { ok: false; message: string; fields?: Record<string, string>; eskirgan?: true }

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
  logError('yangilik-saqlash', e)
  return { ok: false, message: 'Saqlab bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
}

/** Yozuvning eng oxirgi (qoralama bilan) holati qachon saqlangan */
const oxirgi = async (payload: Payload, id: number) => payload.findByID({ collection: 'news', id, depth: 0, draft: true, overrideAccess: true, select: { updatedAt: true, tgSentAt: true } })

/** Shakl ochilgandan beri (`asos`) boshqa xodim saqlaganmi. Bot yangilikni kanalga yuborganda ham yozuv yangilanadi — bu tahrir emas. */
async function ozgargan(payload: Payload, id: number, asos: string | null): Promise<string | null> {
  if (!asos) return null
  const hozir = await oxirgi(payload, id)
  if (hozir.updatedAt === asos) return null
  if (hozir.tgSentAt && Math.abs(Date.parse(hozir.updatedAt) - Date.parse(hozir.tgSentAt)) < 5000) {
    const v = await payload.findVersions({ collection: 'news', where: { parent: { equals: id } }, sort: '-updatedAt', limit: 2, depth: 0, overrideAccess: true })
    if (v.docs[1]?.version.updatedAt === asos) return null
  }
  return hozir.updatedAt
}

/**
 * Saqlaş: `draft` — qoralama (saytda körinmaydi, eʼlon qilingan nusxa özgarmaydi), `publish` — saytga çiqadi.
 * Payload'ning ruxsatlari, imlo hook'lari va versiyalar tarixi işlaydi (user bilan, overrideAccess: false).
 */
export async function saveNews(id: number | null, input: NewsInput, mode: 'draft' | 'publish', asos: string | null = null): Promise<SaveResult> {
  if ((id !== null && !isId(id)) || !input || typeof input !== 'object') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()

  const data = {
    title: input.title.trim(),
    generateSlug: input.generateSlug,
    // Payload slug'ni beforeChange'da yasaydi, “majburiy” tekshiruvi esa undan oldin ishlaydi —
    // shuning uchun yangi yangilikda manzil sarlavhadan shu yerda yasaladi (aks holda yaratib bo'lmaydi)
    ...(input.generateSlug ? (id ? {} : { slug: await boshSlug(payload, 'news', slugifyUz(input.title.trim())) }) : { slug: input.slug.trim() }),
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
    if (id && mode === 'publish' && (await tashkilotniki(payload, user, [id]))) return { ok: false, message: TASHKILOTNIKI }
    if (id) {
      const vaqt = await ozgargan(payload, id, asos)
      if (vaqt) return eskirgan(vaqt)
    }
    const doc = id
      ? await payload.update({ collection: 'news', id, data, draft: mode === 'draft', locale: 'uz', user, overrideAccess: false })
      : await payload.create({ collection: 'news', data: data as never, draft: mode === 'draft', locale: 'uz', user, overrideAccess: false })
    // e'lon qilinganda — kanalga (belgilangan, hali yuborilmagan va sanasi kelgan bo'lsa; kelajakdagisini taymer yuboradi)
    let tg: TgOutcome | undefined
    let updatedAt = doc.updatedAt
    if (mode === 'publish' && doc.tgSend && !doc.tgSentAt && !doc.tgId && new Date(doc.publishedAt ?? 0).getTime() <= Date.now() + 60_000 && tgPostEnabled()) {
      const r = await sendNewsToChannel(payload, doc.id)
      tg = r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString() } : { ok: false, message: r.message }
      if (r.ok) updatedAt = (await oxirgi(payload, doc.id)).updatedAt
    }
    revalidatePath('/boshqaruv/yangiliklar')
    revalidatePath('/boshqaruv')
    return { ok: true, id: doc.id, status: doc._status ?? 'draft', updatedAt, tg }
  } catch (e) {
    return fromError(e)
  }
}

/** Tashkilot materialidan chiqqan yangilikni e’lon qilish va saytdan olish — matbuot xizmati rahbarining vakolati (material-actions.ts dagi bilan bir xil) */
const TASHKILOTNIKI = 'Bu yangilik boshlang‘ich tashkilot materialidan olingan. Uni e’lon qilish va saytdan olish matbuot xizmati rahbariga ruxsat etilgan.'
async function tashkilotniki(payload: Awaited<ReturnType<typeof getPayloadClient>>, user: User, ids: number[]): Promise<boolean> {
  if (elonHuquqi(user)) return false
  return (await payload.count({ collection: 'news', where: { and: [{ id: { in: ids } }, { org: { exists: true } }] }, overrideAccess: true })).totalDocs > 0
}

/** Saytdan oliş: eʼlon qilingan yangilik qoralamaga qaytadi. `updatedAt` — bitta yangilik olinganda uning yangi holati (tahrir shakli uchun) */
export async function unpublishNews(idsIn: number[]): Promise<{ ok: boolean; message: string; updatedAt?: string }> {
  const ids = toIds(idsIn)
  if (!ids.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()
  if (await tashkilotniki(payload, user, ids)) return { ok: false, message: TASHKILOTNIKI }
  let n = 0
  let updatedAt: string | undefined
  for (const id of ids) {
    try {
      const d = await payload.update({ collection: 'news', id, data: { _status: 'draft' }, locale: 'uz', user, overrideAccess: false })
      updatedAt = d.updatedAt
      n++
    } catch (e) {
      logError('yangilik-olish', e)
    }
  }
  revalidatePath('/boshqaruv/yangiliklar')
  revalidatePath('/boshqaruv')
  return { ok: n === ids.length, message: n === ids.length ? `${n} ta yangilik saytdan olindi` : `${ids.length} tadan ${n} tasi saytdan olindi. Qolganini olib bo‘lmadi, qayta urinib ko‘ring.`, ...(ids.length === 1 ? { updatedAt } : {}) }
}

/** Eʼlon qiliş (röyxatdan bir neçtasini birdan) */
export async function publishNews(idsIn: number[]): Promise<{ ok: boolean; message: string }> {
  const ids = toIds(idsIn)
  if (!ids.length) return { ok: false, message: 'Hech narsa tanlanmagan.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()
  if (await tashkilotniki(payload, user, ids)) return { ok: false, message: TASHKILOTNIKI }
  let n = 0
  for (const id of ids) {
    try {
      await payload.update({ collection: 'news', id, data: { _status: 'published' }, locale: 'uz', user, overrideAccess: false })
      n++
    } catch (e) {
      if (!(e instanceof ValidationError)) logError('yangilik-elon', e)
    }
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
  if (!user || user.role !== 'admin') return { ok: false, message: await ruxsatYoq('O‘chirish faqat administratorga ruxsat etilgan.') }
  const rad = await parolsiz()
  if (rad) return { ok: false, message: rad }
  const payload = await getPayloadClient()
  let n = 0
  let boglangan = false
  for (const id of ids) {
    try {
      await payload.delete({ collection: 'news', id, user, overrideAccess: false })
      n++
    } catch (e) {
      logError('yangilik-ochirish', e)
      // 23502, 23503 — yozuvga reaksiya yoki baho bog‘langan
      const kod = (e as { code?: string; cause?: { code?: string } })?.cause?.code ?? (e as { code?: string })?.code ?? ''
      if (kod === '23502' || kod === '23503' || /not-null|foreign key/i.test(e instanceof Error ? e.message : '')) boglangan = true
    }
  }
  revalidatePath('/boshqaruv/yangiliklar')
  revalidatePath('/boshqaruv')
  return { ok: n === ids.length, message: n === ids.length ? `${n} ta yangilik o‘chirildi` : `${ids.length > 1 ? `${ids.length} tadan ${n} tasi o‘chirildi. Qolganini` : 'Yangilikni'} o‘chirib bo‘lmadi${boglangan ? ': unga o‘quvchilarning reaksiyasi yoki bahosi bog‘langan' : ''}. Uni saytda ko‘rsatmaslik uchun “Saytdan olish” tugmasini bosing.` }
}

/** Kanalga qo'lda yuborish yoki qayta urinish (“Telegram kanal” kartochkasidagi tugma) */
export async function sendNewsTelegram(id: number): Promise<TgOutcome> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()
  const r = await sendNewsToChannel(payload, id)
  revalidatePath('/boshqaruv/yangiliklar')
  return r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString(), updatedAt: (await oxirgi(payload, id)).updatedAt } : { ok: false, message: r.message }
}

/** Tahrirdan keyin kanaldagi post matnini yangilash */
export async function updateNewsTelegram(id: number): Promise<TgOutcome> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  if (!user || !canEdit(user.role)) return { ok: false, message: await ruxsatYoq() }
  const r = await updateChannelPost(await getPayloadClient(), id)
  return r.ok ? { ok: true, url: r.url || null, sentAt: new Date().toISOString() } : { ok: false, message: r.message }
}
