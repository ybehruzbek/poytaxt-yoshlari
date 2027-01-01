import 'server-only'
import { CHANNEL } from '@/lib/tg/channel'
import { tgPostEnabled } from '@/lib/tg/post'

import type { Payload, Where } from 'payload'

import { NEWS_CATEGORIES } from '@/collections/News'
import { qidiruvMatni } from '@/lib/telefon'
import { yangilikSonlari } from '@/lib/material/korish'
import type { Media } from '@/payload-types'

import { getPayloadClient } from './auth'

export const CATEGORIES = NEWS_CATEGORIES.map((c) => ({ value: c.value, t: c.label }))
export const KINDS = [
  { value: 'yangilik', t: 'Yangilik' },
  { value: 'elon', t: 'E’lon' },
  { value: 'tadbir', t: 'Kelgusi tadbir' },
  { value: 'tabrik', t: 'Tabrik' },
] as const

export const PER_PAGE = 20

export type ListParams = { q?: string; holat?: string; turkum?: string; tur?: string; tartib?: string; sahifa?: string }

export const thumbOf = (img: unknown) => {
  const m = img as Media | null | undefined
  return m && typeof m === 'object' ? (m.sizes?.thumb?.url ?? m.url ?? null) : null
}

const HOLAT_TURI = ['published', 'rejada', 'draft'] as const
export type NewsHolat = (typeof HOLAT_TURI)[number]
/** `published` — saytda, `rejada` — e’lon qilingan, lekin sanasi hali kelmagan, `draft` — saytda yo‘q; `tahriri` — saytga chiqarilmagan tahriri bor */
export type NewsHolati = { holat: NewsHolat; tahriri: boolean }

/**
 * Saytda e’lon qilingan nusxa saqlanib, ustidan qoralama yozilgan yangiliklar. Oxirgi versiyasi “qoralama” bo‘lsa ham
 * yangilik saytda turadi, shuning uchun holat asosiy jadvaldan olinadi: id → e’lon qilingan nusxaning sanasi.
 */
async function tahrirliElonlar(payload: Payload): Promise<Map<number, string>> {
  const q = await payload.find({ collection: 'news', draft: true, where: { _status: { equals: 'draft' } }, pagination: false, depth: 0, overrideAccess: true, select: { slug: true } })
  if (!q.docs.length) return new Map()
  const e = await payload.find({ collection: 'news', where: { and: [{ id: { in: q.docs.map((d) => d.id) } }, { _status: { equals: 'published' } }] }, pagination: false, depth: 0, overrideAccess: true, select: { publishedAt: true } })
  return new Map(e.docs.map((d) => [d.id, d.publishedAt]))
}

/** Ro'yxat: qidiruv, holat, turkum va tur böyiça filtr; xodim uçun eng oxirgi (qoralama bilan) holati körsatiladi */
export async function listNews(p: ListParams) {
  const payload = await getPayloadClient()
  const hozir = new Date().toISOString()
  const tahrirli = await tahrirliElonlar(payload)
  const [saytda, rejada] = [[...tahrirli].filter(([, s]) => s <= hozir), [...tahrirli].filter(([, s]) => s > hozir)].map((l) => l.map(([id]) => id))
  // yangiligi o‘chirilgan eski versiyalar ro‘yxatga raqamsiz qator bo‘lib tushmaydi
  const and: Where[] = [{ id: { exists: true } }]
  const q = qidiruvMatni(p.q ?? '')
  if (q) and.push({ title: { like: q } })
  if (p.turkum && CATEGORIES.some((c) => c.value === p.turkum)) and.push({ category: { equals: p.turkum } })
  if (p.tur && KINDS.some((k) => k.value === p.tur)) and.push({ kind: { equals: p.tur } })
  const elon = { _status: { equals: 'published' } }
  const qoshib = (w: Where, ids: number[]): Where => (ids.length ? { or: [w, { id: { in: ids } }] } : w)
  const shart: Record<NewsHolat, Where> = {
    published: qoshib({ and: [elon, { publishedAt: { less_than_equal: hozir } }] }, saytda),
    rejada: qoshib({ and: [elon, { publishedAt: { greater_than: hozir } }] }, rejada),
    draft: { and: [{ _status: { equals: 'draft' } }, ...(tahrirli.size ? [{ id: { not_in: [...tahrirli.keys()] } }] : [])] },
  }
  const holat = HOLAT_TURI.find((h) => h === p.holat)
  const page = Math.max(1, Number.parseInt(p.sahifa ?? '1', 10) || 1)
  const sort = p.tartib === 'eski' ? 'publishedAt' : p.tartib === 'tahrir' ? '-updatedAt' : '-publishedAt'
  // sonlar ham ro‘yxat bilan bir manbadan (oxirgi versiyalardan) olinadi, aks holda ular bir-biriga mos kelmaydi
  const son = (w?: Where) => payload.find({ collection: 'news', where: { and: w ? [...and, w] : and }, limit: 1, depth: 0, draft: true, overrideAccess: true, select: { slug: true } }).then((r) => r.totalDocs)

  const shartlar: Where[] = holat ? [...and, shart[holat]] : and
  // ko‘rishlar soni alohida jadvalda: avval mos yangiliklar son bo‘yicha saralanadi, keyin shu sahifadagilari olinadi
  const korilgan = async () => {
    const l = (await payload.find({ collection: 'news', where: { and: shartlar }, sort: '-publishedAt', pagination: false, depth: 0, draft: true, overrideAccess: true, select: { slug: true } })).docs.map((d) => d.id)
    const k = await yangilikSonlari(l)
    return l.sort((a, b) => k.get(b)!.koris - k.get(a)!.koris)
  }
  const tartib = p.tartib === 'korish' ? await korilgan() : null
  const shu = tartib?.slice((page - 1) * PER_PAGE, page * PER_PAGE)

  const [res0, all, published, rejadagi, draft] = await Promise.all([
    payload.find({
      collection: 'news',
      where: { and: shu ? [{ id: { in: shu.length ? shu : [0] } }] : shartlar },
      sort,
      page: shu ? 1 : page,
      limit: PER_PAGE,
      depth: 1,
      draft: true,
      overrideAccess: true,
      select: { title: true, category: true, kind: true, publishedAt: true, updatedAt: true, image: true, _status: true, slug: true },
    }),
    son(),
    son(shart.published),
    son(shart.rejada),
    son(shart.draft),
  ])
  const jamiS = tartib ? Math.max(1, Math.ceil(tartib.length / PER_PAGE)) : 0
  const res = shu ? { ...res0, docs: shu.flatMap((id) => res0.docs.filter((d) => d.id === id)), totalDocs: tartib!.length, page, totalPages: jamiS, hasPrevPage: page > 1, hasNextPage: page < jamiS } : res0
  const sonlar = await yangilikSonlari(res.docs.map((d) => d.id))
  const holati = (n: { id: number; _status?: string | null; publishedAt?: string | null }): NewsHolati => {
    const sana = tahrirli.get(n.id) ?? (n._status === 'published' ? n.publishedAt : null)
    return { holat: !sana ? 'draft' : sana > hozir ? 'rejada' : 'published', tahriri: tahrirli.has(n.id) }
  }
  return { ...res, sonlar, holatlar: new Map(res.docs.map((d) => [d.id, holati(d)])), counts: { all, published, rejada: rejadagi, draft } }
}

/** Saytda turgan (e’lon qilingan) nusxaning sanasi; saytda bo‘lmasa — null */
export async function elonSanasi(id: number): Promise<string | null> {
  const payload = await getPayloadClient()
  const r = await payload.find({ collection: 'news', where: { and: [{ id: { equals: id } }, { _status: { equals: 'published' } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true, select: { publishedAt: true } })
  return r.docs[0]?.publishedAt ?? null
}

/** Tahrir uçun bitta yangilik — eng oxirgi saqlangan (qoralama) holatida */
export async function getNews(id: number) {
  const payload = await getPayloadClient()
  try {
    return await payload.findByID({ collection: 'news', id, depth: 1, draft: true, locale: 'uz', overrideAccess: true })
  } catch {
    return null
  }
}

export async function listAuthors() {
  const payload = await getPayloadClient()
  const r = await payload.find({ collection: 'authors', limit: 200, sort: 'name', depth: 0, overrideAccess: true, select: { name: true, position: true } })
  return r.docs.map((a) => ({ id: a.id, name: a.name, position: a.position ?? '' }))
}

export async function versionCount(id: number) {
  const payload = await getPayloadClient()
  const r = await payload.countVersions({ collection: 'news', where: { parent: { equals: id } }, overrideAccess: true }).catch(() => ({ totalDocs: 0 }))
  return r.totalDocs
}

const mediaItem = (m: unknown) => {
  const x = m as Media | null | undefined
  return x && typeof x === 'object'
    ? { id: x.id, url: x.sizes?.card?.url ?? x.url ?? '', thumb: x.sizes?.thumb?.url ?? x.url ?? '', alt: x.alt ?? '', w: x.width, h: x.height }
    : null
}

/** Shakl uçun boşlanğiç qiymatlar (yangi yangilik yoki bazadagi yozuv) */
export function formInit(doc: Awaited<ReturnType<typeof getNews>>, elon: string | null = null) {
  const idOf = (v: unknown) => (typeof v === 'number' ? v : v && typeof v === 'object' ? (v as { id: number }).id : null)
  return {
    id: doc?.id ?? null,
    status: (doc?._status ?? 'draft') as 'draft' | 'published',
    /** saytda turgan nusxaning sanasi (ustidan qoralama yozilgan bo‘lishi mumkin) */
    elon,
    updatedAt: doc?.updatedAt ?? null,
    image: doc ? mediaItem(doc.image) : null,
    gallery: (doc?.gallery ?? []).map(mediaItem).filter((x): x is NonNullable<typeof x> => !!x),
    /** Telegram kanal holati (formadagi “Telegram kanal” kartochkasi) */
    tg: {
      enabled: tgPostEnabled(),
      sentAt: doc?.tgSentAt ?? null,
      url: doc?.tgMessageId && !process.env.TG_POST_CHAT?.trim() ? `https://t.me/${CHANNEL}/${doc.tgMessageId}` : null,
      fromChannel: Boolean(doc?.tgId && !doc?.tgMessageId),
    },
    data: {
      title: doc?.title ?? '',
      slug: doc?.slug ?? '',
      generateSlug: doc ? doc.generateSlug !== false : true,
      category: doc?.category ?? 'kengash',
      kind: doc?.kind ?? 'yangilik',
      publishedAt: doc?.publishedAt ?? new Date().toISOString(),
      eventDate: doc?.eventDate ?? null,
      eventPlace: doc?.eventPlace ?? '',
      image: doc ? idOf(doc.image) : null,
      imageCaption: doc?.imageCaption ?? '',
      excerpt: doc?.excerpt ?? '',
      content: doc?.content ?? null,
      gallery: (doc?.gallery ?? []).map(idOf).filter((x): x is number => x !== null),
      author: doc ? idOf(doc.author) : null,
      tags: doc?.tags ?? [],
      source: doc?.source ?? '',
      tgSend: doc ? doc.tgSend === true : true,
      tgText: doc?.tgText ?? '',
    },
  }
}
