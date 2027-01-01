import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { yangiBaza } from '../lib/yetakchi-suratlar'

/**
 * Saytda yozilgan ikki yangilikning (Senatga tashrif, 2026-12-14) kanaldan avtomatik olingan nusxalari saytdan olinadi.
 * O'chirilmaydi — qoralamaga o'tkaziladi, admin panelda qoladi. Avtomatik olish 2026-12-15 da to'xtatilgan.
 */
const TAKROR = [7279, 7289]

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  if (await yangiBaza(db)) return
  const res = await payload.find({
    collection: 'news',
    where: { and: [{ tgId: { in: TAKROR } }, { _status: { equals: 'published' } }] },
    depth: 0,
    limit: 10,
    overrideAccess: true,
    req,
  })
  for (const d of res.docs) {
    await payload.update({ collection: 'news', id: d.id, data: { _status: 'draft' }, depth: 0, overrideAccess: true, req })
  }
  payload.logger.info(`[takror] ${res.docs.length} ta takror yangilik qoralamaga o'tkazildi`)
}

export async function down({ payload, req }: MigrateDownArgs): Promise<void> {
  await payload.update({
    collection: 'news',
    where: { tgId: { in: TAKROR } },
    data: { _status: 'published' },
    depth: 0,
    overrideAccess: true,
    req,
  })
}
