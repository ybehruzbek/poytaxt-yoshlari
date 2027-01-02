'use server'

import { createHash, randomBytes } from 'crypto'
import { cookies, headers } from 'next/headers'
import { getPayload } from 'payload'

import { clientIp, kunlikTolgan, rateLimited } from '@/lib/rate-limit'
import { REACTIONS, type ReactionKind } from '@/collections/NewsReactions'
import config from '@/payload.config'

import { ratingStats, reactionCounts, type ReactionCounts, type RatingStats } from '@/lib/news-votes'
import { logError } from '@/lib/log-error'

/** Bitta tarmoqdan bitta maqolaga kuniga shuncha yangi ovoz: OTT Wi-Fi’sida ko‘p odam bor, lekin belgisiz so‘rovlar bilan reytingni sun’iy oshirib bo‘lmaydi */
const YANGI_OVOZ = 60

export type { ReactionCounts, RatingStats }
export type RateResult = { ok: boolean; message?: string; stats?: RatingStats; mine?: number }

/** Ovoz egasi — brauzer, IP emas: bir OTT yoki uy tarmog‘idagi odamlar bir-birining bahosini o‘chirib yubormasin */
async function ovozKaliti(): Promise<string> {
  const k = await cookies()
  const bor = k.get('ovoz')?.value
  if (bor && /^[\w-]{22}$/.test(bor)) return bor
  const yangi = randomBytes(16).toString('base64url')
  k.set('ovoz', yangi, { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 365 * 86_400 })
  return yangi
}

/** Bitta tomonidan bitta maqolaga bitta baho; qayta baholansa — yangilanadi. Kalit saqlanmaydi, faqat xeshi */
export async function rateNews(newsId: number, value: number): Promise<RateResult> {
  if (!Number.isInteger(newsId) || newsId < 1 || !Number.isInteger(value) || value < 1 || value > 5)
    return { ok: false, message: 'Baho 1 dan 5 gacha bo‘lishi kerak.' }

  const ip = clientIp(await headers())
  if (rateLimited(ip, 'rating') || rateLimited(`${ip}:${newsId}`, 'rating-maqola')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.' }

  try {
    const payload = await getPayload({ config })
    // maqola mavjud va eʼlon qilinganmi
    const doc = await payload.find({
      collection: 'news',
      where: { and: [{ id: { equals: newsId } }, { _status: { equals: 'published' } }] },
      limit: 1,
      depth: 0,
      select: { title: true },
    })
    if (!doc.docs[0]) return { ok: false, message: 'Maqola topilmadi.' }

    const voter = createHash('sha256')
      .update(`${process.env.PAYLOAD_SECRET ?? ''}:${await ovozKaliti()}:${newsId}`)
      .digest('hex')
    const prev = await payload.find({
      collection: 'news-ratings',
      where: { and: [{ news: { equals: newsId } }, { voter: { equals: voter } }] },
      limit: 1,
      overrideAccess: true,
    })
    if (prev.docs[0]) {
      await payload.update({ collection: 'news-ratings', id: prev.docs[0].id, data: { value }, overrideAccess: true })
    } else {
      if (kunlikTolgan(`baho:${ip}:${newsId}`, YANGI_OVOZ)) return { ok: false, message: 'Bu tarmoqdan bugun juda ko‘p ovoz berildi. Ertaga qayta urinib ko‘ring.' }
      await payload.create({ collection: 'news-ratings', data: { news: newsId, value, voter }, overrideAccess: true })
    }
    return { ok: true, stats: await ratingStats(newsId), mine: value }
  } catch (err) {
    logError('baho', err)
    return { ok: false, message: 'Bahoni saqlab bo‘lmadi. Keyinroq qayta urinib ko‘ring.' }
  }
}

export type ReactResult = { ok: boolean; message?: string; counts?: ReactionCounts; mine?: ReactionKind | null }

/** Bitta tomonidan bitta reaksiya: boşqasini bossa — almaşadi, şuni qayta bossa — olib taşlanadi */
export async function reactNews(newsId: number, kind: string): Promise<ReactResult> {
  if (!Number.isInteger(newsId) || newsId < 1 || !REACTIONS.includes(kind as ReactionKind))
    return { ok: false, message: 'Noto‘g‘ri reaksiya.' }
  const ip = clientIp(await headers())
  if (rateLimited(ip, 'rating') || rateLimited(`${ip}:${newsId}`, 'rating-maqola')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan so‘ng qayta urinib ko‘ring.' }
  try {
    const payload = await getPayload({ config })
    const pub = await payload.find({
      collection: 'news',
      where: { and: [{ id: { equals: newsId } }, { _status: { equals: 'published' } }] },
      limit: 1,
      depth: 0,
      select: { title: true },
    })
    if (!pub.docs[0]) return { ok: false, message: 'Maqola topilmadi.' }
    const voter = createHash('sha256').update(`${process.env.PAYLOAD_SECRET ?? ''}:r:${await ovozKaliti()}:${newsId}`).digest('hex')
    const prev = await payload.find({
      collection: 'news-reactions',
      where: { and: [{ news: { equals: newsId } }, { voter: { equals: voter } }] },
      limit: 1,
      overrideAccess: true,
    })
    let mine: ReactionKind | null = kind as ReactionKind
    if (prev.docs[0] && prev.docs[0].kind === kind) {
      await payload.delete({ collection: 'news-reactions', id: prev.docs[0].id, overrideAccess: true })
      mine = null
    } else if (prev.docs[0]) {
      await payload.update({ collection: 'news-reactions', id: prev.docs[0].id, data: { kind: kind as ReactionKind }, overrideAccess: true })
    } else {
      if (kunlikTolgan(`reaksiya:${ip}:${newsId}`, YANGI_OVOZ)) return { ok: false, message: 'Bu tarmoqdan bugun juda ko‘p ovoz berildi. Ertaga qayta urinib ko‘ring.' }
      await payload.create({ collection: 'news-reactions', data: { news: newsId, kind: kind as ReactionKind, voter }, overrideAccess: true })
    }
    return { ok: true, counts: await reactionCounts(newsId), mine }
  } catch (err) {
    logError('reaksiya', err)
    return { ok: false, message: 'Reaksiyani saqlab bo‘lmadi.' }
  }
}
