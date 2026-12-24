import 'server-only'

import { createHmac } from 'node:crypto'

import { logError } from '@/lib/log-error'

import { botYoqilgan, tg } from './api'
import { kelgan, type Update } from './kelgan'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')

/** Telegram har so‘rovda shu maxfiy qiymatni yuboradi — begona so‘rovlar rad etiladi */
export const webhookSiri = () => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update('tg-webhook').digest('hex')

/** Serverda webhook o‘rnatiladi; lokalda (https yo‘q) xabarlar so‘rab olinadi */
export async function botniUla(): Promise<void> {
  const g = globalThis as { __tgChat?: boolean }
  if (!botYoqilgan() || g.__tgChat) return
  g.__tgChat = true
  const allowed_updates = ['message', 'my_chat_member']
  if (SITE.startsWith('https://')) {
    for (let i = 0; i < 5; i++) {
      try {
        await tg('setWebhook', { url: `${SITE}/api/telegram`, secret_token: webhookSiri(), allowed_updates, max_connections: 5 })
        return
      } catch (e) {
        logError('telegram-webhook', e)
        await new Promise((r) => setTimeout(r, 15_000 * (i + 1)))
      }
    }
    return
  }
  await tg('deleteWebhook', {}).catch((e) => logError('telegram', e))
  let offset = 0
  for (;;) {
    try {
      const l = await tg<Update[]>('getUpdates', { offset, timeout: 25, allowed_updates }, 35_000)
      for (const u of l) {
        offset = u.update_id + 1
        await kelgan(u).catch((e) => logError('telegram-kelgan', e))
      }
    } catch (e) {
      logError('telegram-sorov', e)
      await new Promise((r) => setTimeout(r, 5000))
    }
  }
}
