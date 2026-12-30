import 'server-only'

import { logError } from '@/lib/log-error'

import { botYoqilgan, tg } from './api'
import { yopiqGuruh } from './xodim'
import { db } from './yozish'
import { xavfsiz } from './xodim-matn'

const vaqt = () => new Date().toLocaleTimeString('ru-RU', { timeZone: 'Asia/Tashkent', hour: '2-digit', minute: '2-digit' })

/** Qaror qabul qilingach, xodimlar guruhidagi o‘sha arizaning xabari natija bilan yangilanadi. Ro‘yxatga yig‘ilgan xabarlarga tegilmaydi */
export async function guruhdaBelgila(kalitlar: string[], natija: string, kim: string): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const l = (await (await db()).find({ collection: 'tg-notices', where: { and: [{ key: { in: kalitlar } }, { msg: { exists: true } }] }, limit: 10, depth: 0, pagination: false, overrideAccess: true })).docs
    const guruh = l.length ? await yopiqGuruh() : null
    if (!guruh) return
    for (const x of l)
      if (x.chat === guruh && x.msg && x.matn)
        await tg('editMessageText', { chat_id: x.chat, message_id: x.msg, parse_mode: 'HTML', text: `${x.matn}\n\n<b>${xavfsiz(natija)}</b>\n${xavfsiz(kim)}, ${vaqt()}`.slice(0, 4000), link_preview_options: { is_disabled: true } }).catch((e) => logError('telegram-guruh-belgi', e))
  } catch (e) {
    logError('telegram-guruh-belgi', e)
  }
}
