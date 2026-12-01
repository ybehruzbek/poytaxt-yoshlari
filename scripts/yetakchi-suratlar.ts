/** Lokal baza uchun: pnpm payload run scripts/yetakchi-suratlar.ts (serverda — 20261201_120000_yetakchi_suratlar migratsiyasi) */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { yetakchiSuratlariniAlmashtir } from '../src/lib/yetakchi-suratlar'

const payload = await getPayload({ config })
await yetakchiSuratlariniAlmashtir(payload)
process.exit(0)
