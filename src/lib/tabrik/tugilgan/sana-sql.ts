import 'server-only'

import { sql } from '@payloadcms/db-postgres'

/** “YYYY-MM-DD” ko‘rinishidagi to‘g‘ri yozilgan sana */
export const SANA = sql.raw(`~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'`)
const shuOdam = (t: string) => sql.raw(`${t}."tg_chat_id" = o."tg_chat_id" AND lower(btrim(${t}."first_name")) = lower(btrim(o."first_name"))`)
/** Yetakchi yoki koordinatorning (`officers` o) o‘sha Telegram hisobi va ismdagi boshqa lavozimi, a’zolik yoki volontyorlik yozuvidan tug‘ilgan sanasi va jinsi */
const MANBALAR = sql`(
    SELECT e."birth_date" tug, e."gender"::text jins, 0 n, e."id" FROM "officers" e WHERE e."birth_date" ${SANA} AND ${shuOdam('e')}
    UNION ALL
    SELECT m."birth_date", m."gender"::text, 1, m."id" FROM "memberships" m WHERE m."birth_date" ${SANA} AND ${shuOdam('m')}
    UNION ALL
    SELECT v."birth_date", v."gender"::text, 2, v."id" FROM "volunteers" v WHERE v."birth_date" ${SANA} AND ${shuOdam('v')}
  )`
export const SANA_MANBAI = sql`SELECT (array_agg(z.tug ORDER BY z.n, z."id" DESC))[1] tug, (array_agg(z.jins ORDER BY z.n, z."id" DESC) FILTER (WHERE z.jins IS NOT NULL))[1] jins FROM ${MANBALAR} z`
/** Sanasi ma’lummi: o‘zi yozgan yoki arizasidan topilgan */
export const SANASI_BOR = sql`(COALESCE(o."birth_date" ${SANA}, false) OR EXISTS (SELECT 1 FROM ${MANBALAR} z))`
