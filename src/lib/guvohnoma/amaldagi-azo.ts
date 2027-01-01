import { sql } from '@payloadcms/db-postgres'

import { bugunSana } from './muddat'

/**
 * “A’zolar soni” degan hamma joyda bitta qoida: guvohnomasi bor, bekor qilinmagan, rad etilmagan va muddati tugamagan.
 * `t` — so‘rovdagi jadval nomi yoki qisqartmasi.
 */
export const amaldagiAzo = (t = 'memberships') => sql.raw(`(${t}."cert_no" IS NOT NULL AND ${t}."cert_revoked_at" IS NULL AND ${t}."status"::text <> 'rad' AND (${t}."cert_valid_until" IS NULL OR ${t}."cert_valid_until" >= '${bugunSana()}'))`)
