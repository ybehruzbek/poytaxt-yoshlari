import 'server-only'

import { NEWS_CARD_SELECT, saytda, toNewsCard, type NewsCard } from '@/lib/news'
import { db } from '@/lib/tgchat/yozish'
import type { News } from '@/payload-types'

/** Tashkilotning e’lon qilingan oxirgi materiallari (yangilik, e’lon, maqola, tadbir) */
export async function tashkilotMateriallari(org: string): Promise<NewsCard[]> {
  const r = await (await db()).find({ collection: 'news', where: { and: [saytda(), { org: { equals: org } }] }, sort: '-publishedAt', limit: 9, depth: 1, pagination: false, select: NEWS_CARD_SELECT, overrideAccess: true })
  return r.docs.map((d) => toNewsCard(d as News))
}
