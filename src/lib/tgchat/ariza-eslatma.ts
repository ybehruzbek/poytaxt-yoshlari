import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'

import { botYoqilgan, TgXato } from './api'
import { blokXatosi } from './blok'
import { db, drizzle, matnYubor } from './yozish'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
const matn = (ism?: string) =>
  `${ism ? `${ism}, a` : 'A'}’zolik arizangiz yakunlanmay qolibdi.\n\nIsmingiz, tug‘ilgan sanangiz va o‘qish yoki ish joyingizni yozsangiz, guvohnomangiz shu yerga keladi. Bu ikki daqiqacha vaqt oladi, telefon raqamingiz tasdiqlangan, kod so‘ralmaydi.\n\nSavolingiz bo‘lsa, shu yerga yozing.`

/**
 * Telefonini tasdiqlab, lekin arizani yubormagan odamga bir marta eslatiladi: 3 soatdan keyin, 2 kundan kechikmay, faqat kunduzi.
 * Bir odamga umrida bitta: `tg_notices` kaliti band qilinadi. Xodim bilan yozishayotgan va bloklangan odamga bormaydi.
 */
export async function arizaEslat(): Promise<number> {
  // matn odamlarga avtomatik boradi: Kengash tasdiqlab, serverda ARIZA_ESLATMA=1 qo‘yilmaguncha yuborilmaydi
  if (!botYoqilgan() || process.env.ARIZA_ESLATMA !== '1') return 0
  const soat = Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: 'Asia/Tashkent' }))
  if (soat < 9 || soat >= 21) return 0
  const d = await drizzle()
  const r = await d.execute(sql`SELECT t."id" FROM "tg_chats" t WHERE t."phone" IS NOT NULL AND NOT COALESCE(t."blocked", false) AND COALESCE(t."blok_soni", 0) < 2 AND t."kut_at" IS NULL
      AND EXISTS (SELECT 1 FROM "tg_links" l WHERE l."chat_id" = t."id" AND l."sahifa" = 'azo' AND l."verified_at" BETWEEN now() - interval '2 days' AND now() - interval '3 hours')
      AND NOT EXISTS (SELECT 1 FROM "tg_links" l WHERE l."chat_id" = t."id" AND l."created_at" > now() - interval '1 hour')
      AND NOT EXISTS (SELECT 1 FROM "memberships" m WHERE m."tg_chat_id" = t."id") AND NOT EXISTS (SELECT 1 FROM "officers" o WHERE o."tg_chat_id" = t."id") AND NOT EXISTS (SELECT 1 FROM "users" u WHERE u."tg_id" = t."chat_id")
      AND NOT EXISTS (SELECT 1 FROM "tg_notices" n WHERE n."key" = 'ariza-eslat:' || t."id") ORDER BY t."id" LIMIT 60`)
  let n = 0
  for (const x of r.rows) {
    const id = Number(x.id)
    const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`ariza-eslat:${id}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    const c = await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })
    if (!c || c.blocked) continue
    try {
      const ism = c.name?.trim().split(/\s+/)[0]
      await matnYubor(c, matn(ism && /^\p{L}{2,20}$/u.test(ism) ? ism : undefined), undefined, [{ text: 'Arizani davom ettirish', url: `${SITE}/uz/boglanish/azo-bolish` }])
      n++
    } catch (e) {
      if (!(e instanceof TgXato && e.kod === 403)) logError('ariza-eslatma', e)
      else await blokXatosi(id, e).catch(() => null)
    }
    await new Promise((k) => setTimeout(k, 100))
  }
  return n
}
