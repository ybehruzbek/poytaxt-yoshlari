import 'server-only'

import { createHmac } from 'node:crypto'

import { logError } from '@/lib/log-error'

import { botYoqilgan, tg } from './api'
import { kelgan, type Update } from './kelgan'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')

/** Telegram har so‘rovda shu maxfiy qiymatni yuboradi — begona so‘rovlar rad etiladi */
export const webhookSiri = () => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update('tg-webhook').digest('hex')

/** Botning profili: odam uni ochganda kimniki va nima uchun kerakligi ko‘rinadi */
async function profil() {
  await tg('setMyDescription', {
    description:
      'O‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashining rasmiy boti.\n\nBu yerda ariza va murojaatingiz uchun tasdiqlash kodi hamda a’zolik guvohnomangizni olasiz, murojaatingizga Kengash xodimlaridan javob olasiz.\n\nRasmiy sayt: yoshkent.uz',
  })
  await tg('setMyShortDescription', { short_description: 'Yoshlar ittifoqi Toshkent shahar hududiy Kengashining rasmiy boti. Sayt: yoshkent.uz' })
  // yozish maydoni yonidagi doimiy tugma: hamma uchun a’zo kabineti. Yetakchi va xodimda o‘z tugmasi turadi (yetakchim.ts, panel.ts)
  if (SITE.startsWith('https://')) await tg('setChatMenuButton', { menu_button: { type: 'web_app', text: 'Kabinet', web_app: { url: `${SITE}/uz/kabinet` } } })
  await tg('setMyCommands', { commands: [{ command: 'kabinet', description: 'Shaxsiy kabinetim' }, { command: 'guvohnoma', description: 'Guvohnomamni olish' }, { command: 'til', description: 'Til / Язык' }, { command: 'yetakchim', description: 'Yoshlar yetakchimga yozish' }, { command: 'bosqich', description: 'Mening a’zolik bosqichim' }, { command: 'start', description: 'Botni ishga tushirish' }] })
}

/** Serverda webhook o‘rnatiladi; lokalda (https yo‘q) xabarlar so‘rab olinadi */
export async function botniUla(): Promise<void> {
  const g = globalThis as { __tgChat?: boolean }
  if (!botYoqilgan() || g.__tgChat) return
  g.__tgChat = true
  void profil().catch((e) => logError('telegram-profil', e))
  const allowed_updates = ['message', 'edited_message', 'callback_query', 'my_chat_member', 'chat_join_request']
  if (SITE.startsWith('https://')) {
    for (let i = 0; i < 5; i++) {
      try {
        await tg('setWebhook', { url: `${SITE}/api/telegram`, secret_token: webhookSiri(), allowed_updates, max_connections: 20 })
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
