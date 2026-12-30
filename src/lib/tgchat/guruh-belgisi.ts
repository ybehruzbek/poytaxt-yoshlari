import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { getUser } from '@/lib/boshqaruv/auth'
import { logError } from '@/lib/log-error'

import { botYoqilgan, tg } from './api'
import { yopiqGuruh } from './xodim'
import { xavfsiz } from './xodim-matn'
import { drizzle } from './yozish'

const vaqt = () => new Date().toLocaleTimeString('ru-RU', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' })

/**
 * Qaror qabul qilingach (panelda yoki botda), xodimlar guruhidagi o‘sha arizaning xabari natija bilan yangilanadi. Ro‘yxatga
 * yig‘ilgan xabarlarga tegilmaydi. `guruh`: “suhbat:ID” — shu suhbatning hamma xabarlari, “ijro:ID” — murojaat ijrosi qadamlari.
 */
export async function guruhdaBelgila(kalitlar: string[], natija: string, guruh?: `suhbat:${number}` | `ijro:${number}`, kim?: string): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const nom = kim ?? (await getUser())?.name ?? ''
    const d = await drizzle()
    const [tur, id] = guruh?.split(':') ?? []
    const qosh =
      tur === 'suhbat' ? sql`OR "key" LIKE ${`suhbat:${Number(id)}:%`}` : tur === 'ijro' ? sql`OR "key" IN (SELECT 'ijro:' || "id" FROM "appeal_steps" WHERE "appeal_id" = ${Number(id)})` : sql``
    const l = (await d.execute(sql`SELECT "id", "chat", "msg"::bigint AS msg, "matn" FROM "tg_notices" WHERE "msg" IS NOT NULL AND ("key" IN (SELECT json_array_elements_text(${JSON.stringify(kalitlar)}::json)) ${qosh}) ORDER BY "id" DESC LIMIT 20`)).rows as { id: number; chat: string; msg: string; matn: string }[]
    const g = l.length ? await yopiqGuruh() : null
    if (!g) return
    for (const x of l) {
      if (x.chat !== g || !x.matn) continue
      await tg('editMessageText', { chat_id: x.chat, message_id: Number(x.msg), parse_mode: 'HTML', text: `${x.matn}\n\n<b>${xavfsiz(natija)}</b>\n${[xavfsiz(nom), vaqt()].filter(Boolean).join(', ')}`.slice(0, 4000), link_preview_options: { is_disabled: true } }).catch((e) => logError('telegram-guruh-belgi', e))
      // suhbat davom etadi: keyingi javob eski xabarni qayta yozmaydi
      if (tur === 'suhbat') await d.execute(sql`UPDATE "tg_notices" SET "msg" = NULL, "matn" = NULL WHERE "id" = ${x.id}`)
    }
  } catch (e) {
    logError('telegram-guruh-belgi', e)
  }
}
