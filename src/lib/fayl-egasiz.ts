import type { CollectionAfterDeleteHook, PayloadRequest } from 'payload'

import { logError } from './log-error'

const EGALAR = {
  'membership-photos': [['memberships', 'photo'], ['officers', 'photo'], ['volunteers', 'photo']],
  'appeal-files': [['appeals', 'file'], ['achievements', 'file'], ['level-requests', 'files']],
} as const

/** Maxfiy fayl boshqa yozuvda ishlatilmayotgan bo‘lsa o‘chiriladi (surat takror ariza birlashtirilganda eski yozuvga o‘tadi) */
async function ochir(req: PayloadRequest, tur: keyof typeof EGALAR, id: number) {
  const o = { req, overrideAccess: true } as const
  for (const [collection, maydon] of EGALAR[tur]) if ((await req.payload.count({ ...o, collection, where: { [maydon]: { in: [id] } } })).totalDocs) return
  await req.payload.delete({ ...o, collection: tur, id, depth: 0 })
}

/** Yozuv qayerdan o‘chirilsa ham, unga biriktirilgan surat yoki hujjat serverda qolib ketmaydi */
export const faylOchir =
  (tur: keyof typeof EGALAR, maydon: string): CollectionAfterDeleteHook =>
  async ({ doc, req }) => {
    const x = (doc as Record<string, unknown>)[maydon]
    for (const f of Array.isArray(x) ? x : [x]) {
      const id = typeof f === 'object' && f ? (f as { id: number }).id : f
      if (typeof id === 'number') await ochir(req, tur, id).catch((e) => logError('egasiz-fayl', e))
    }
  }

/** Maxfiy fayl brauzer keshida va qidiruvda qolmasin; rasm bo‘lmagan fayl panel ichida ochilmay, yuklab olinadi */
export const maxfiySarlavha = ({ headers }: { headers: Headers }) => {
  headers.set('Cache-Control', 'private, no-store')
  headers.set('X-Robots-Tag', 'noindex')
  if (!headers.get('Content-Type')?.startsWith('image/')) headers.set('Content-Disposition', 'attachment')
  return headers
}
