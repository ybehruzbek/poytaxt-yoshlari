import type { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

import { yetakchiSuratlariniAlmashtir } from '../lib/yetakchi-suratlar'

/** OTT yetakchilarining 59 ta yangi fonsiz surati media'ga yuklanadi (src/lib/yetakchi-suratlar.ts) */
export async function up({ payload, req }: MigrateUpArgs): Promise<void> {
  await yetakchiSuratlariniAlmashtir(payload, req)
}

export async function down({ payload }: MigrateDownArgs): Promise<void> {
  payload.logger.warn('[yetakchi suratlari] orqaga qaytarilmaydi — zaxira nusxadan tiklang')
}
