import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { drizzle } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { yetakchiChati } from './azolar'

/**
 * Ochiq oynada yangilik bormi: oxirgi xabar, uning holati va yozishma holati bitta qisqa belgida. Oyna shu belgini so‘rab turadi va
 * faqat u o‘zgarganda sahifani yangilaydi: aks holda har necha soniyada butun kabinet qayta hisoblanardi.
 */
const birinchi = async (q: ReturnType<typeof sql>) => String((await (await drizzle()).execute(q)).rows[0]?.b ?? '')

export const suhbatBelgisi = (y: Officer, id: number) => birinchi(sql`SELECT concat_ws(':', t."status", t."result", t."name", max(m."id"), max(m."updated_at"), count(m."id")) AS b FROM "leader_threads" t LEFT JOIN "leader_messages" m ON m."thread_id" = t."id"
  WHERE t."id" = ${id} AND t."place" = ${y.place} AND (t."kind" = 'murojaat' OR t."leader_chat_id" = ${yetakchiChati(y) ?? 0}) GROUP BY t."id"`)

export const ijroBelgisi = (y: Officer, id: number) => birinchi(sql`SELECT concat_ws(':', a."ijro", a."ijro_muddat", a."ijro_at", max(s."id"), max(s."updated_at"), count(s."id")) AS b FROM "appeals" a LEFT JOIN "appeal_steps" s ON s."appeal_id" = a."id"
  WHERE a."id" = ${id} AND a."ijro_place" = ${y.place} AND a."ijro" IS NOT NULL GROUP BY a."id"`)
