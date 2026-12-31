import 'server-only'

import { createHmac, randomBytes } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import type { TgGroup } from '@/payload-types'

import { botNomi, tg } from './api'
import { db, drizzle } from './yozish'

/**
 * Volontyorlarning yopiq guruhi. Bot guruh yarata olmaydi: guruhni xodim ochadi va paneldagi bir martalik havola bilan
 * botni administrator qilib qo‘shadi. Bot “so‘rov bilan kiriladigan” havola yaratadi va so‘rovni faqat arizasi qabul
 * qilingan volontyorga tasdiqlaydi — havola begonaga tushsa ham, u guruhga kira olmaydi.
 */
const KALIT = 'volontyor'
const KOD_MUDDATI = 60 * 60_000
const xesh = (kod: string) => createHmac('sha256', process.env.PAYLOAD_SECRET ?? '').update(`tg-guruh:${kod}`).digest('hex')

export type GuruhChat = { id: number; type: string; title?: string; username?: string }

const top = async (): Promise<TgGroup | null> =>
  (await (await db()).find({ collection: 'tg-groups', where: { key: { equals: KALIT } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
const yangila = async (id: number, data: Partial<TgGroup>) => (await db()).update({ collection: 'tg-groups', id, data, overrideAccess: true })
const ayt = (chat: number | string, text: string) => tg('sendMessage', { chat_id: chat, text }).catch((e) => logError('telegram-guruh', e))

/** Panel uchun holat: `havola` bo‘lsa, guruh ishlashga tayyor */
export async function guruhHolati(): Promise<{ nom: string; tayyor: boolean } | null> {
  const g = await top()
  return g?.chatId ? { nom: g.title ?? 'Guruh', tayyor: !!g.link } : null
}
export const guruhHavolasi = async () => (await top())?.link ?? null

/** Guruhni ulash uchun bir martalik kod: avvalgi guruh yangisi ulanguncha ishlayveradi */
export async function guruhKodi(): Promise<{ kod: string; url: string }> {
  const kod = randomBytes(18).toString('base64url')
  const data = { codeHash: xesh(kod), codeAt: new Date().toISOString() }
  const g = await top()
  if (g) await yangila(g.id, data)
  else await (await db()).create({ collection: 'tg-groups', data: { key: KALIT, ...data }, overrideAccess: true })
  return { kod, url: `https://t.me/${await botNomi()}?startgroup=${kod}&admin=invite_users` }
}

/** Kirish havolasi. Botda huquq yetmasa — null, administrator huquqi berilgach qayta urinib ko‘riladi */
async function havolaYarat(g: TgGroup): Promise<boolean> {
  try {
    const r = await tg<{ invite_link: string }>('createChatInviteLink', { chat_id: g.chatId, name: 'Volontyorlar (sayt)', creates_join_request: true })
    await yangila(g.id, { link: r.invite_link })
    return true
  } catch {
    return false
  }
}
const TAYYOR = 'Guruh saytga ulandi. Endi arizasi qabul qilingan volontyorlarga shu guruh havolasi yuboriladi va ularning so‘rovini bot tasdiqlaydi.'

/** Shu guruh boshqa vazifaga ulanganmi: volontyorlar va xodimlar guruhi bitta bo‘lib qolmasin, arizalar volontyorlarga ko‘rinmasin */
export const boshqaVazifada = async (chat: number, key: string) =>
  (await (await db()).count({ collection: 'tg-groups', where: { and: [{ chatId: { equals: String(chat) } }, { key: { not_equals: key } }] }, overrideAccess: true })).totalDocs > 0

/** Guruhga “/start KOD” yoki “/ulash KOD” yozildi */
export async function guruhgaUla(chat: GuruhChat, kod: string): Promise<void> {
  // kod bitta amal bilan ishlatib qo‘yiladi: ikkinchi guruh shu kod bilan ulanmaydi
  const r = await (await drizzle()).execute(
    sql`UPDATE "tg_groups" SET "code_hash" = NULL WHERE "key" = ${KALIT} AND "code_hash" = ${xesh(kod)} AND "code_at" > ${new Date(Date.now() - KOD_MUDDATI).toISOString()}::timestamptz RETURNING "id"`,
  )
  if (!r.rows.length) return
  const id = Number(r.rows[0].id)
  if (chat.username) {
    await ayt(chat.id, 'Bu guruh ommaviy. Volontyorlar uchun yopiq guruh oching va boshqaruv panelida ulashni qaytadan boshlang.')
    return
  }
  if (await boshqaVazifada(chat.id, KALIT)) {
    await ayt(chat.id, 'Bu guruh saytga boshqa vazifa uchun ulangan. Volontyorlar uchun alohida yopiq guruh oching.')
    return
  }
  const g = await yangila(id, { chatId: String(chat.id), title: (chat.title ?? 'Guruh').slice(0, 200), link: null })
  await ayt(chat.id, (await havolaYarat(g)) ? TAYYOR : 'Guruh topildi. Botni administrator qiling va unga “Foydalanuvchilarni taklif qilish” huquqini bering, shundan so‘ng ulash o‘zi yakunlanadi.')
}

/** Botning guruhdagi huquqi o‘zgardi: administrator bo‘ldi, huquqi olindi yoki guruhdan chiqarildi */
export async function guruhHuquqi(chat: GuruhChat, a: { status: string; can_invite_users?: boolean }): Promise<void> {
  const g = await top()
  if (!g || g.chatId !== String(chat.id)) return
  if (a.status === 'left' || a.status === 'kicked') await yangila(g.id, { chatId: null, link: null, title: null })
  else if (a.status !== 'administrator' || !a.can_invite_users) await yangila(g.id, { link: null })
  else if (!g.link && !chat.username && (await havolaYarat(g))) await ayt(chat.id, TAYYOR)
}

/** Telegram guruhni superguruhga o‘tkazsa, uning raqami almashadi */
export async function guruhKochdi(eski: number, yangi: number): Promise<void> {
  const g = await top()
  if (g?.chatId === String(eski)) await havolaYarat(await yangila(g.id, { chatId: String(yangi), link: null }))
}

/** Guruhga kirish so‘rovi: arizasi qabul qilingan volontyor kiritiladi, boshqalar guruh administratorining qaroriga qoladi */
export async function guruhSorovi(chat: GuruhChat, kim: number): Promise<void> {
  const g = await top()
  if (!g || g.chatId !== String(chat.id)) return
  const v = await (await db()).count({
    collection: 'volunteers',
    where: { and: [{ 'tgChat.chatId': { equals: String(kim) } }, { status: { equals: 'qabul' } }, { certRevokedAt: { exists: false } }] },
    overrideAccess: true,
  })
  if (v.totalDocs) await tg('approveChatJoinRequest', { chat_id: chat.id, user_id: kim }).catch((e) => logError('telegram-guruh', e))
}
