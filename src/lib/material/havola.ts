import 'server-only'

import { db } from '@/lib/tgchat/yozish'
import type { OrgMaterial } from '@/payload-types'

/** E’lon qilingan materialning saytdagi manzili */
export async function saytHavolasi(m: OrgMaterial): Promise<string | null> {
  if (m.status !== 'elon') return null
  const id = m.news && typeof m.news === 'object' ? m.news.id : m.news
  if (id) {
    const n = await (await db()).findByID({ collection: 'news', id, depth: 0, select: { slug: true }, overrideAccess: true, disableErrors: true })
    return n?.slug ? `/uz/yangiliklar/${n.slug}` : null
  }
  return m.album ? '/uz/axborot-xizmati/fotogalereya' : m.videoDoc ? '/uz/axborot-xizmati/videogalereya' : null
}
