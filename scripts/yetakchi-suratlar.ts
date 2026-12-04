/** Lokal baza uchun: pnpm payload run scripts/yetakchi-suratlar.ts (serverda — 20261201 va 20261203 migratsiyalari) */
import { getPayload } from 'payload'

import config from '../src/payload.config'
import { suratlarniAlmashtir, yetakchiSuratlariniAlmashtir, YANGI_SURATLAR_2 } from '../src/lib/yetakchi-suratlar'

const payload = await getPayload({ config })
await yetakchiSuratlariniAlmashtir(payload)
await suratlarniAlmashtir(payload, YANGI_SURATLAR_2)
process.exit(0)
