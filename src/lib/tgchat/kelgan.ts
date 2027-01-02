import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import type { TgChat } from '@/payload-types'

import { BOSQICH_BUYRUQ, bosqichXabari } from './bosqich'
import { faoliyatMatni, faoliyatTugma } from './faoliyat'
import { type GuruhChat, guruhgaUla, guruhHuquqi, guruhKochdi, guruhSorovi } from './guruh'
import { GUVOHNOMA_BUYRUQ, guvohnomaSora, guvohnomaTugma } from './guvohnoma-sora'
import { KABINET_BUYRUQ, kabinetXabari, tuzilmaBoshla } from './kabinet'
import { orinTugma } from './orin'
import { PANEL_BUYRUQ, panelXabari } from './panel'
import { ozJavob } from './oz-javob'
import { arizaTugmasi, azomi, kodJonat, kodYubor, kutayotgan, raqamSora, tasdiqlanganmi } from './tasdiq'
import { raqamsiz } from '@/lib/yetakchi/suhbat'
import { elonmi } from '@/lib/yetakchi/elon-belgisi'
import { oziningRaqami, raqamYozilgan } from './telefon'
import { tg } from './api'
import { kalitYop } from './yop'
import { BUYRUQ, chatYoz, db, drizzle, matnYubor, yoz } from './yozish'
import { YETAKCHIM_BUYRUQ, yetakchimMenyu, yetakchimTugma, yetakchimXabari, yetakchiSuhbati } from './yetakchim'
import { SAVOLLAR, savolJavobi, savolTugma, XODIMGA_OTDI } from './savol'
import { stolMatni, stolOch, stolTugma, stolXodimi } from './stol'
import { xodimBuyrugi, xodimgaUla, xodimHuquqi, xodimKochdi } from './xodim'
import { blokBelgila } from './blok'
import { BLOK_OGOH, BLOK_RAD } from './blok-matn'
import { TIL_BUYRUQ, tilSora, tilTugma } from './til'
import { isTadbirStart, tadbirStart, tadbirTugma } from '@/lib/tadbir/xabar'

import { tugmaKimniki } from './til-kesh'
import { salomBer } from './salom'
import { joyMatni, joyTugma } from './hamma-joy'
import { sanaMatni, sanaTugma } from './tugilgan-sana'

type User = { id: number; first_name?: string; last_name?: string; username?: string }
type Fayl = { file_id: string; file_name?: string }
type Msg = {
  message_id: number
  chat: GuruhChat
  message_thread_id?: number
  is_topic_message?: boolean
  migrate_to_chat_id?: number
  from?: User
  text?: string
  caption?: string
  /** albom: bir nechta fayl birga yuborilganda hammasida bir xil */
  media_group_id?: string
  photo?: Fayl[]
  document?: Fayl
  voice?: Fayl
  audio?: Fayl
  video?: Fayl
  video_note?: Fayl
  contact?: { phone_number: string; first_name?: string; user_id?: number }
  location?: { latitude: number; longitude: number }
  sticker?: object
  dice?: object
  poll?: object
  story?: object
  game?: object
  paid_media?: object
  checklist?: object
  reply_to_message?: { message_id: number; text?: string; caption?: string; from?: { is_bot?: boolean } }
}
export type Update = { update_id: number; message?: Msg; edited_message?: Msg; my_chat_member?: { chat: GuruhChat; new_chat_member: { status: string; can_invite_users?: boolean; can_manage_topics?: boolean } }; chat_join_request?: { chat: GuruhChat; from: User }; callback_query?: { id: string; from: User; data?: string; message?: { message_id: number; chat: GuruhChat } } }

const GURUH = /^(super)?group$/

async function suhbat(u: User): Promise<TgChat> {
  const payload = await db()
  const chatId = String(u.id)
  const data = { username: u.username ?? null, name: [u.first_name, u.last_name].filter(Boolean).join(' ').slice(0, 120) || null, blocked: false }
  const top = async () => (await payload.find({ collection: 'tg-chats', where: { chatId: { equals: chatId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
  const bor = await top()
  if (bor) {
    if (bor.username === data.username && bor.name === data.name && !bor.blocked) return bor
    await chatYoz(bor.id, data)
    return { ...bor, ...data }
  }
  try {
    return await payload.create({ collection: 'tg-chats', data: { chatId, ...data }, overrideAccess: true })
  } catch (e) {
    const boshqasi = await top() // bir vaqtda ikkita xabar kelganda biri yaratib ulgurgan
    if (boshqasi) return boshqasi
    throw e
  }
}

/** “A’zo bo‘lish”: raqami ma’lum odamga ariza tasdiqlangan holda ochiladi, saytda kod so‘ralmaydi. A’zo bo‘lsa — kabineti */
async function azoBoshla(chat: TgChat): Promise<void> {
  if (await azomi(chat.id)) return kabinetXabari(chat)
  if ((chat.blokSoni ?? 0) >= 2) return matnYubor(chat, BLOK_RAD)
  if (chat.blokSoni) await matnYubor(chat, BLOK_OGOH)
  if (!chat.phone) return void (await raqamSora(chat, 'A’zo bo‘lish uchun telefon raqamingiz kerak.', 'Shundan so‘ng ariza sahifasi ochiladi.'))
  await matnYubor(chat, 'Pastdagi tugmani bosib, arizani to‘ldiring. Telegram hisobingiz tasdiqlangan holda ochiladi, kod so‘ralmaydi. Tugma 1 soat amal qiladi, uni boshqalarga yubormang.', undefined, [await arizaTugmasi(chat, 'azo')])
}

/** Bitta odam botni xabarga ko‘mib tashlamasin: daqiqasiga 30 ta. Ish stolidagi xodim tez ishlaydi, unga 150 ta */
const oqim = new Map<number, number[]>()
function kop(id: number, chegara = 30) {
  const now = Date.now()
  if (oqim.size > 5000) for (const [k, v] of oqim) if (now - v[v.length - 1] > 60_000) oqim.delete(k)
  const l = (oqim.get(id) ?? []).filter((t) => now - t < 60_000)
  l.push(now)
  oqim.set(id, l.slice(-(chegara + 2)))
  return l.length > chegara ? (l.length === chegara + 1 ? 'ayt' : 'jim') : null
}

const TAHRIR = '\n\nTahrirlangan matni: '
/** Odam yuborgan xabarini tahrirladi: avvalgi matni ham, yangisi ham ko‘rinib turadi. Navbatdagi o‘rni o‘zgarmaydi */
async function tahrirlandi(m: Msg): Promise<void> {
  const matn = kalitYop(m.text ?? m.caption ?? '').slice(0, 5000)
  if (!matn || m.chat.type !== 'private' || kop(m.chat.id)) return
  const [d, key] = [await drizzle(), `${m.chat.id}:${m.message_id}`]
  const shart = (s: string, kim: ReturnType<typeof sql>) => sql`WHERE "key" = ${key} AND ${kim} AND split_part(COALESCE("text", ''), ${TAHRIR}, 2) <> ${s} AND COALESCE("text", '') <> ${s}`
  const yangi = (s: string) => sql`split_part(COALESCE("text", ''), ${TAHRIR}, 1) || ${TAHRIR} || ${s}`
  const r = await d.execute(sql`UPDATE "tg_messages" SET "text" = ${yangi(matn)}, "updated_at" = now() ${shart(matn, sql`"dir" = 'in'`)} RETURNING "chat_id"`)
  if (r.rows.length) await d.execute(sql`UPDATE "tg_chats" SET "unread" = COALESCE("unread", 0) + 1 WHERE "id" = ${Number(r.rows[0].chat_id)} AND "kut_at" IS NOT NULL`)
  // yetakchi ko‘radigan nusxada telefon raqami va kod tahrir orqali ham ochilmaydi; yopilgan yoki Kengashga o‘tgan suhbat o‘zgarmaydi
  const y = raqamsiz(matn)
  await d.execute(sql`UPDATE "leader_messages" SET "text" = ${yangi(y)}, "updated_at" = now() ${shart(y, sql`"thread_id" IN (SELECT "id" FROM "leader_threads" WHERE "status"::text IN ('yangi', 'jarayonda'))`)}`)
  await d.execute(sql`UPDATE "appeal_steps" SET "text" = ${yangi(y)}, "updated_at" = now() ${shart(y, sql`"appeal_id" IN (SELECT "id" FROM "appeals" WHERE "ijro"::text IN ('yetakchida', 'natija'))`)}`)
}

const QABUL = 'Xabaringiz qabul qilindi. Kengash xodimlari shu yerda javob beradi.'
/** Oxirgi 12 soatda odam allaqachon javob yoki tasdiq olganmi: “qabul qilindi” deyish takrorlanmaydi. Botning boshqa xabarlari hisobga kirmaydi */
async function aytilganmi(chat: number): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`SELECT 1 FROM "tg_messages" WHERE "chat_id" = ${chat} AND "dir" = 'out' AND "created_at" > now() - interval '12 hours'
    AND (("by" IS NOT NULL AND "by" NOT LIKE 'raqam:%') OR starts_with("text", ${QABUL}) OR starts_with("text", ${XODIMGA_OTDI})) LIMIT 1`)
  return r.rows.length > 0
}

/** Botga kelgan yangilanish: “Start”, xabar, fayl, botni bloklash. Yozishma faqat shaxsiy suhbatdan olinadi. */
export async function kelgan(u: Update): Promise<void> {
  // xabar ostidagi tugma: faqat shaxsiy suhbatda. Javob qaytmasa, tugma telefonda “aylanib” qoladi
  if (u.callback_query) {
    const c = u.callback_query
    tugmaKimniki(c.id, String(c.from.id))
    if (c.data?.startsWith('l:') && c.message?.chat.type === 'private') {
      if (!kop(c.from.id)) {
        const chat = await suhbat(c.from)
        const til = await tilTugma(chat, c.data, c.message.message_id)
        if (til) await salomBer(chat).catch((e) => logError('telegram-til', e))
        // rus tilini tanlagan a’zoga guvohnomaning ruscha ko‘rinishi ham taklif qilinadi
        if (til === 'ru') await guvohnomaSora(chat, true).catch((e) => logError('telegram-til', e))
      }
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id }).catch(() => null))
    }
    // xodimning ish stoli: javob natija bilan birga ko‘rsatiladi
    if (c.data?.startsWith('s:') && c.message?.chat.type === 'private') {
      const x = await stolXodimi(String(c.from.id))
      const text = x && !kop(-c.from.id, 150) ? await stolTugma(x, c.data.slice(0, 64), c.message.message_id).catch((e) => (logError('telegram-stol', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.')) : undefined
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('k:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await faoliyatTugma(await suhbat(c.from), c.data.slice(0, 64), c.message.message_id).catch((e) => (logError('telegram-faoliyat', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('b:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await sanaTugma(await suhbat(c.from), c.data.slice(0, 64), c.message.message_id).catch((e) => (logError('tugilgan-sana', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('j:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await joyTugma(await suhbat(c.from), c.data.slice(0, 64), c.message.message_id).catch((e) => (logError('tug-joy', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('o:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await orinTugma(await suhbat(c.from), c.message.message_id).catch((e) => (logError('telegram-orin', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('e:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await tadbirTugma(await suhbat(c.from), c.data.slice(0, 64)).catch((e) => (logError('telegram-tadbir', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data?.startsWith('g:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await guvohnomaTugma(await suhbat(c.from), c.data).catch((e) => (logError('telegram-guvohnoma', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    if (c.data === 'f:a' && c.message?.chat.type === 'private') {
      if (!kop(c.from.id)) await azoBoshla(await suhbat(c.from)).catch((e) => logError('telegram-azo', e))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id }).catch(() => null))
    }
    if (c.data?.startsWith('f:') && c.message?.chat.type === 'private') {
      const text = kop(c.from.id) ? undefined : await savolTugma(await suhbat(c.from), c.data.slice(0, 64), c.message.message_id).catch((e) => (logError('telegram-savol', e), 'Bajarib bo‘lmadi. Qayta urinib ko‘ring.'))
      return void (await tg('answerCallbackQuery', { callback_query_id: c.id, ...(text ? { text } : {}) }).catch(() => null))
    }
    await tg('answerCallbackQuery', { callback_query_id: c.id }).catch(() => null)
    if (c.message?.chat.type !== 'private' || !c.data?.startsWith('y:') || kop(c.from.id)) return
    return yetakchimTugma(await suhbat(c.from), c.data.slice(0, 64))
  }
  if (u.chat_join_request) return guruhSorovi(u.chat_join_request.chat, u.chat_join_request.from.id)
  const b = u.my_chat_member
  if (b && GURUH.test(b.chat.type)) return void (await Promise.all([guruhHuquqi(b.chat, b.new_chat_member), xodimHuquqi(b.chat, b.new_chat_member)]))
  if (b && b.chat.type === 'private') {
    if (b.new_chat_member.status === 'kicked') return blokBelgila({ chatId: String(b.chat.id) })
    await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blocked" = false, "updated_at" = now() WHERE "chat_id" = ${String(b.chat.id)}`)
    return
  }
  if (u.edited_message) return tahrirlandi(u.edited_message)
  const m = u.message
  // guruhdagi yozishmalar o‘qilmaydi va saqlanmaydi: faqat ulash, /holat va /hafta buyruqlari hamda guruh raqami almashgani hisobga olinadi
  if (m && GURUH.test(m.chat.type)) {
    if (m.migrate_to_chat_id) return void (await Promise.all([guruhKochdi(m.chat.id, m.migrate_to_chat_id), xodimKochdi(m.chat.id, m.migrate_to_chat_id)]))
    const kod = /^\/(?:start|ulash)(?:@\w+)?\s+([\w-]{24})\s*$/.exec(m.text ?? '')
    if (!kod) return xodimBuyrugi(m.chat, m.text ?? '', m.is_topic_message ? m.message_thread_id : undefined)
    if (!(await xodimgaUla(m.chat, kod[1]))) await guruhgaUla(m.chat, kod[1])
    return
  }
  if (!m?.from || m.chat.type !== 'private') return
  const ortiqcha = kop(m.from.id)
  if (ortiqcha === 'jim') return
  const chat = await suhbat(m.from)
  if (ortiqcha) return void (await matnYubor(chat, 'Xabarlar juda ko‘p. Iltimos, bir daqiqadan keyin davom eting: shu orada yozilganlari Kengashga yetib bormaydi.'))

  if (await stolMatni(chat, m.text ?? '', m.message_id)) return
  // “Start”, “#start” va “/new” ham oddiy “Start” hisoblanadi
  const start = /^\/start(?:\s+(\S+))?/.exec(m.text ?? '') ?? /^[/#]?(?:start|new|старт)()$/i.exec((m.text ?? '').trim())
  // xodimga salomlashuv o‘rniga ish stoli ochiladi; havola bilan kelgan “Start” odatdagidek ishlaydi
  if (start && !start[1]) {
    const x = await stolXodimi(chat.chatId)
    if (x) return stolOch(x)
  }
  if (start?.[1] && isTadbirStart(start[1])) return tadbirStart(chat, start[1])
  if (start?.[1] === 'yetakchim') return yetakchimMenyu(chat)
  if (start?.[1] === 'tuzilma') return tuzilmaBoshla(chat)
  if (start) {
    if (start[1] && (await kodYubor(start[1], chat))) return
    if (!start[1]) return chat.til ? salomBer(chat) : tilSora(chat)
    await matnYubor(chat, (await tasdiqlanganmi(start[1], chat)) ? 'Telegram hisobingiz allaqachon tasdiqlangan. Saytga qaytib, davom eting.' : 'Tasdiqlash havolasining muddati tugagan. Iltimos, saytdagi shaklda tasdiqlashni qaytadan boshlang.')
    return
  }

  if (TIL_BUYRUQ.test(m.text ?? '')) return tilSora(chat)
  if (GUVOHNOMA_BUYRUQ.test(m.text ?? '')) return guvohnomaSora(chat)
  if (BOSQICH_BUYRUQ.test(m.text ?? '')) return bosqichXabari(chat)
  if (YETAKCHIM_BUYRUQ.test(m.text ?? '')) return yetakchimMenyu(chat)
  if (KABINET_BUYRUQ.test(m.text ?? '')) return (await yetakchiByChat(chat.id)) ? yetakchimMenyu(chat) : kabinetXabari(chat)
  if (PANEL_BUYRUQ.test(m.text ?? '')) return panelXabari(chat)

  // notanish buyruq: xodimga bormaydi, nima qilish mumkinligi aytiladi. Ortidan gap yozilgan bo‘lsa, u oddiy savol bo‘lib ketadi
  if (BUYRUQ.test(m.text ?? '')) return matnYubor(chat, 'Bunday buyruq yo‘q. Savolingizni oddiy so‘z bilan shu yerga yozing yoki ro‘yxatdan tanlang.', undefined, [SAVOLLAR])

  // yetakchi yoki koordinatordan so‘ralgan tug‘ilgan sana
  if (m.text && (await sanaMatni(chat, m.text, `${chat.chatId}:${m.message_id}`))) return

  // a’zo yoki volontyordan so‘ralgan tug‘ilgan joy
  if (m.text && (await joyMatni(chat, m.text, `${chat.chatId}:${m.message_id}`))) return

  // yetakchi bo‘lmagan arizachidan so‘ralgan fakultet yoki yo‘nalish nomi
  if (m.text && (await faoliyatMatni(chat, m.text))) return

  if (m.contact) {
    const phone = oziningRaqami(m.contact, m.from.id)
    const havola = await kutayotgan(chat.id)
    if (phone) {
      await chatYoz(chat.id, { phone })
      const yangilangan = { ...chat, phone }
      if (havola) await kodJonat(havola, yangilangan, true)
      else if (!(await azomi(chat.id))) {
        await tg('sendMessage', { chat_id: chat.chatId, text: 'Telefon raqamingiz qabul qilindi.', reply_markup: { remove_keyboard: true } })
        await azoBoshla(yangilangan)
      }
      else await tg('sendMessage', { chat_id: chat.chatId, text: 'Telefon raqamingiz qabul qilindi. Tasdiqlashni davom ettirish uchun saytdagi shaklda botni qayta oching.', reply_markup: { remove_keyboard: true } })
      return
    }
    if (havola && !chat.phone) {
      await raqamSora(chat, 'Bu raqam Sizning Telegram hisobingizga tegishli emas.')
      return
    }
  } else if (m.text && !chat.phone && raqamYozilgan(m.text) && (await kutayotgan(chat.id))) {
    await raqamSora(chat, 'Raqamni yozish shart emas, uni Telegramning o‘zi yuboradi.')
    return
  }

  const [f, kind] = m.photo?.length
    ? ([m.photo[m.photo.length - 1], 'rasm'] as const)
    : m.document
      ? ([m.document, 'fayl'] as const)
      : (m.voice ?? m.audio)
        ? ([(m.voice ?? m.audio)!, 'ovoz'] as const)
        : (m.video ?? m.video_note)
          ? ([(m.video ?? m.video_note)!, 'video'] as const)
          : ([null, undefined] as const)
  if (!f && !m.contact && !m.location && !m.text) {
    // stiker yoki so‘rovnoma hech kimga uzatilmaydi; Telegramning xizmat xabarlariga (masalan, biriktirish) javob ham berilmaydi
    if (m.sticker || m.dice || m.poll || m.story || m.game || m.paid_media || m.checklist) await matnYubor(chat, 'Bunday xabar yetkazilmaydi. Matn, rasm, video, ovozli xabar yoki fayl yuboring.')
    return
  }
  if ((m.contact || m.location) && yetakchiSuhbati(chat)) return matnYubor(chat, `${m.contact ? 'Kontakt' : 'Joylashuv'} yoshlar yetakchisiga yuborilmaydi. Kerakli ma’lumotni so‘z bilan yozing.`)
  const text =
    m.text ??
    m.caption ??
    (m.contact ? `Kontakt: ${m.contact.first_name ?? ''} ${m.contact.phone_number}` : m.location ? `Joylashuv: ${m.location.latitude}, ${m.location.longitude}` : '')
  // yoshlar yetakchisi bilan yozishma alohida turadi, Kengashning umumiy suhbatlariga tushmaydi
  if (!m.contact && !m.location && (text || f) && (await yetakchimXabari(chat, { key: `${chat.chatId}:${m.message_id}`, javobga: m.reply_to_message ? `${chat.chatId}:${m.reply_to_message.message_id}` : undefined, elonga: !!m.reply_to_message?.from?.is_bot && elonmi(m.reply_to_message.text ?? m.reply_to_message.caption), albom: m.media_group_id, m: { text, ...(f && kind ? { fayl: { id: f.file_id, nom: f.file_name, tur: kind } } : {}) } }))) return
  // saytga yoziladigan kod yoki raqam botga yozilgan, yoki xabar faqat minnatdorlik
  if (m.text && !m.reply_to_message && (await ozJavob(chat, m.text, `${chat.chatId}:${m.message_id}`))) return
  // ro‘yxatdagi savolga aynan mos kelsa, bot javob beradi; aks holda xabar odatdagidek xodimga boradi
  if (m.text && !m.reply_to_message && (await savolJavobi(chat, m.text.slice(0, 5000), `${chat.chatId}:${m.message_id}`))) return
  const yangi = await yoz(chat.id, { dir: 'in', text: text.slice(0, 5000), fileId: f?.file_id, fileName: f?.file_name?.slice(0, 200), fileKind: kind, key: `${chat.chatId}:${m.message_id}` })

  // avtomatik tasdiq 12 soatda bir marta
  if (yangi && !(await aytilganmi(chat.id))) await matnYubor(chat, QABUL).catch(() => null)
}
