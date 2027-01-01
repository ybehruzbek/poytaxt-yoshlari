import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { suratlarniAlmashtir, YANGI_SURATLAR_4, yangiBaza } from '../lib/yetakchi-suratlar'

/** Rashidov K. S. ning yangi surati media'ga yuklanadi (src/lib/yetakchi-suratlar.ts) */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  if (await yangiBaza(db)) return
  await suratlarniAlmashtir(payload, YANGI_SURATLAR_4, req)
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('[suratlar] orqaga qaytarilmaydi — zaxira nusxadan tiklang')
}
