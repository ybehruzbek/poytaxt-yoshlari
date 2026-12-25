import 'server-only'

import { logError } from '@/lib/log-error'
import { socialHandle } from '@/lib/socials'
import { getSocials } from '@/lib/socials-server'
import type { TgChat } from '@/payload-types'

import { tg, TgXato } from './api'
import { db } from './yozish'

/**
 * A’zolik guvohnomasi uchun Kengashning Telegram kanaliga obuna sharti. Panelda yoqib-o‘chiriladi: Bog‘lanish → A’zo
 * bo‘lish sahifasi. Kanal — Sayt sozlamalari → Ijtimoiy tarmoqlardagi Telegram havolasi; bot unda administrator bo‘lishi kerak.
 */
export type Obuna = { shart: false } | { shart: true; obuna: boolean; nom: string; url: string }

const AZO = new Set(['creator', 'administrator', 'member'])

export async function obunaHolati(chat: TgChat): Promise<Obuna> {
  const g = await (await db()).findGlobal({ slug: 'azolik-sahifa', depth: 0, overrideAccess: true }).catch(() => null)
  if (!g || g.obunaShart === false) return { shart: false }
  const url = (await getSocials()).telegram
  const nom = url ? socialHandle('telegram', url) : ''
  if (!/^@\w{5,}$/.test(nom)) return { shart: false }
  try {
    const m = await tg<{ status: string; is_member?: boolean }>('getChatMember', { chat_id: nom, user_id: Number(chat.chatId) })
    return { shart: true, obuna: AZO.has(m.status) || (m.status === 'restricted' && !!m.is_member), nom, url }
  } catch (e) {
    if (e instanceof TgXato && /user not found|PARTICIPANT_ID_INVALID/i.test(e.message)) return { shart: true, obuna: false, nom, url }
    // Telegram javob bermasa yoki bot kanaldan chiqarilgan bo‘lsa, a’zolik to‘xtab qolmaydi: nosozlik jurnalga yoziladi
    logError('telegram-obuna', e)
    return { shart: false }
  }
}
