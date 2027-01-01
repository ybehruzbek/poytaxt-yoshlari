import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { suratlarniAlmashtir, YANGI_SURATLAR_2, yangiBaza } from '../lib/yetakchi-suratlar'

/** 61 OTT yetakchisi va 4 Kengash xodimining yangi, qirqilmagan suratlari media'ga yuklanadi (src/lib/yetakchi-suratlar.ts) */
export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  if (await yangiBaza(db)) return
  await suratlarniAlmashtir(payload, YANGI_SURATLAR_2, req)
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('[suratlar] orqaga qaytarilmaydi — zaxira nusxadan tiklang')
}
