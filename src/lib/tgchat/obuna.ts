import 'server-only'

import { logError } from '@/lib/log-error'
import { socialHandle } from '@/lib/socials'
import { getSocials } from '@/lib/socials-server'
import type { TgChat } from '@/payload-types'

import { tg, TgXato } from './api'
import { db } from './yozish'

/**
 * Saytdan ariza yoki murojaat yuborish uchun Kengashning Telegram kanaliga obuna sharti. Panelda yoqib-o‘chiriladi: Bog‘lanish →
 * A’zo bo‘lish sahifasi (arizalar va murojaatlar alohida). Kanal — Sayt sozlamalari → Ijtimoiy tarmoqlardagi Telegram havolasi;
 * bot unda administrator bo‘lishi kerak.
 */
export type Obuna = { shart: false } | { shart: true; obuna: boolean; nom: string; url: string }
export type ObunaTuri = 'ariza' | 'murojaat'

const AZO = new Set(['creator', 'administrator', 'member'])

/** Obuna shart bo‘lgan kanal; shart o‘chirilgan yoki kanal ko‘rsatilmagan bo‘lsa — null */
export async function obunaKanali(tur: ObunaTuri): Promise<{ nom: string; url: string } | null> {
  const g = await (await db()).findGlobal({ slug: 'azolik-sahifa', depth: 0, overrideAccess: true }).catch(() => null)
  if (!g || (tur === 'murojaat' ? g.obunaMurojaat : g.obunaShart) === false) return null
  const url = (await getSocials()).telegram
  const nom = url ? socialHandle('telegram', url) : ''
  return /^@\w{5,}$/.test(nom) ? { nom, url } : null
}

/** Shakl yuborilganda: obuna bo‘lmagan odamga ko‘rsatiladigan yozuv, hammasi joyida bo‘lsa — null */
export async function obunaXatosi(chat: TgChat, tur: ObunaTuri): Promise<string | null> {
  const o = await obunaHolati(chat, tur)
  return o.shart && !o.obuna ? `Davom etish uchun ${o.nom} Telegram kanaliga obuna bo‘ling.` : null
}

export async function obunaHolati(chat: TgChat, tur: ObunaTuri = 'ariza'): Promise<Obuna> {
  const k = await obunaKanali(tur)
  if (!k) return { shart: false }
  const { nom, url } = k
  try {
    const m = await tg<{ status: string; is_member?: boolean }>('getChatMember', { chat_id: nom, user_id: Number(chat.chatId) })
    return { shart: true, obuna: AZO.has(m.status) || (m.status === 'restricted' && !!m.is_member), nom, url }
  } catch (e) {
    if (e instanceof TgXato && /user not found|PARTICIPANT_ID_INVALID/i.test(e.message)) return { shart: true, obuna: false, nom, url }
    // Telegram javob bermasa yoki bot kanaldan chiqarilgan bo‘lsa, ariza va murojaatlar to‘xtab qolmaydi: nosozlik jurnalga yoziladi
    logError('telegram-obuna', e)
    return { shart: false }
  }
}
