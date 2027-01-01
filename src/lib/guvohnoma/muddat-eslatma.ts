import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { SITE } from '@/lib/seo'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { lavozim } from './lavozim'
import { bugunSana, nuqtali, uzaytirishKuni } from './muddat'

const ARIZA = `${SITE}/uz/boglanish/yetakchi-guvohnomasi`

/** Guvohnoma egasiga boradigan matn. `hafta` — bir haftadan kam qolgan: eslatma ikkinchi va oxirgi marta boradi */
export function muddatMatni(post: string, sana: string, hafta: boolean): string {
  const bosh = `${hafta ? 'Eslatma: g' : 'G'}uvohnomangizning amal qilish muddati ${nuqtali(sana)} sanasida tugaydi.`
  if (post === 'volontyor') return `${bosh}\n\nVolontyorlikni davom ettirmoqchi bo‘lsangiz, shu yerga yozing: Kengash guvohnomangizni yana bir yilga uzaytiradi, soatlaringiz saqlanadi.`
  return [
    bosh,
    '',
    post === 'yetakchi' ? 'Shu sanadan keyin yoshlar yetakchisi kabinetingiz yopiladi.' : 'Shu sanadan keyin koordinatorlik vakolatingiz tugagan hisoblanadi.',
    '',
    `Yangi muddatga saylangan bo‘lsangiz, hozirdan yangi ariza bering va unda yangi saylov sanasini ko‘rsating. ${post === 'yetakchi' ? 'Arizani Kengash ko‘rib chiqadi.' : 'Arizani avval yoshlar yetakchingiz, so‘ng Kengash ko‘rib chiqadi.'} Yangi guvohnoma berilganda avvalgisi o‘zi almashtiriladi.`,
  ].join('\n')
}

/** Har daqiqada (9:00–20:00): muddati tugashiga 30 kun va 7 kun qolganda egasiga bittadan eslatma. Yangi arizasi ko‘rib chiqilayotgan odamga yuborilmaydi */
export async function muddatEslat(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 20) return 0
  const d = await drizzle()
  const [bugun, hafta, oy] = [bugunSana(), bugunSana(new Date(Date.now() + 7 * 86_400_000)), uzaytirishKuni()]
  const qism = (jadval: 'officers' | 'volunteers', post: ReturnType<typeof sql>, yana: ReturnType<typeof sql>) => sql`SELECT g."id", ${jadval}::text AS jadval, ${post} AS post, g."cert_valid_until" AS sana, g."tg_chat_id" AS chat,
      'muddat:' || ${jadval}::text || ':' || g."id" || ':' || g."cert_valid_until" || CASE WHEN g."cert_valid_until" <= ${hafta} THEN ':7' ELSE ':30' END AS kalit
    FROM ${sql.identifier(jadval)} g JOIN "tg_chats" c ON c."id" = g."tg_chat_id" AND NOT COALESCE(c."blocked", false)
    WHERE g."status" = 'qabul' AND g."cert_no" IS NOT NULL AND g."cert_revoked_at" IS NULL AND g."cert_valid_until" BETWEEN ${bugun} AND ${oy} ${yana}`
  const r = await d.execute(sql`SELECT * FROM (${qism('officers', sql`g."post"::text`, sql`AND NOT EXISTS (SELECT 1 FROM "officers" y WHERE y."tg_chat_id" = g."tg_chat_id" AND y."id" <> g."id" AND y."cert_no" IS NULL AND y."status" IN ('yangi', 'tavsiya'))`)}
    UNION ALL ${qism('volunteers', sql`'volontyor'`, sql``)}) x WHERE NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = x.kalit) ORDER BY sana, "id" LIMIT 100`)
  let n = 0
  for (const x of r.rows as { post: string; sana: string; chat: number; kalit: string }[]) {
    const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${x.kalit}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    await xabarBer(x.chat, muddatMatni(x.post, x.sana, x.sana <= hafta), x.post === 'volontyor' ? [] : [{ text: 'Yangi ariza berish', url: ARIZA }])
    n++
  }
  return n
}

/** Kengashga: muddati tugayotgan guvohnoma kimniki */
export const muddatQatori = (post: string) => (post === 'volontyor' ? 'Volontyor' : lavozim(post).t)
