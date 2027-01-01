import 'server-only'

import { getPayload, type Where } from 'payload'

import config from '@payload-config'
import { toYnItems, type YnItem } from '@/components/yangiliklar/data'
import type { Locale } from '@/i18n/config'
import type { News } from '@/payload-types'

import { korishBilan } from './material/korish'
import { NEWS_AND_GREETINGS, NEWS_CARD_SELECT, type NewsCard, saytda, toNewsCard, YN_BIRDAN } from './news'

export type Rubrika = { k: NewsCard['category']; t: string; n: number }
const TURKUM = ['kengash', 'boshlangich', 'imkoniyat', 'tadbir', 'maqola', 'tabrik'] as const
export const isTurkum = (x: unknown): x is NewsCard['category'] => TURKUM.includes(x as never)

// teg sahifasida e’lon va tadbirlar ham chiqadi: ularning ostidagi teg havolasi ham shu sahifaga olib keladi
const shart = (teg?: string, turkum?: NewsCard['category']): Where => ({
  and: [
    saytda(),
    teg ? { tags: { contains: teg } } : NEWS_AND_GREETINGS,
    ...(!turkum ? [] : turkum === 'tabrik' ? [{ kind: { equals: 'tabrik' } }] : [{ category: { equals: turkum } }, { kind: { not_equals: 'tabrik' } }]),
  ],
})

/** Yangiliklar ro‘yxatining bir bo‘lagi: ro‘yxat qancha uzaysa ham sahifa og‘irlashmaydi va eskilari yo‘qolmaydi */
export async function yangiliklar(o: { locale: Locale; teg?: string; turkum?: NewsCard['category']; dan?: number }): Promise<YnItem[]> {
  const r = await (await getPayload({ config })).find({
    collection: 'news',
    locale: o.locale,
    limit: YN_BIRDAN,
    page: Math.floor((o.dan ?? 0) / YN_BIRDAN) + 1,
    select: NEWS_CARD_SELECT,
    sort: ['-publishedAt', '-id'],
    depth: 1,
    where: shart(o.teg, o.turkum),
  })
  // qisqa mazmun ro‘yxatda ko‘rinmaydi, brauzerga ham yuborilmaydi
  return toYnItems(await korishBilan(r.docs.map((d) => ({ ...toNewsCard(d as News), excerpt: '' }))))
}

/** Har rubrikada nechta yangilik borligi, ko‘rinish tartibida */
export async function rubrikalar(teg?: string): Promise<Rubrika[]> {
  const p = await getPayload({ config })
  const l = await Promise.all(TURKUM.map(async (k) => ({ k, t: toNewsCard({ kind: k === 'tabrik' ? 'tabrik' : 'yangilik', category: k, publishedAt: new Date().toISOString() } as unknown as News).categoryLabel, n: (await p.count({ collection: 'news', where: shart(teg, k) })).totalDocs })))
  return l.filter((x) => x.n > 0)
}
