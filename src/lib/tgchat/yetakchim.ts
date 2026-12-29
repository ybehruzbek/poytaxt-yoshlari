import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiYetakchi, muallifByChat, yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { azoByChat, yetakchiChati } from '@/lib/yetakchi/azolar'
import { azoYozdi, kabinetTugmasi, type Mavzu, type Mazmun, mavzuNomi, murojaatOch, oluvchi, sonlar, yetakchiYozdi, yozishmaOch } from '@/lib/yetakchi/suhbat'
import type { LeaderThread, Membership, Officer, TgChat } from '@/payload-types'

import { tg } from './api'
import { xodimTop } from './panel'
import { db, drizzle } from './yozish'

/**
 * A’zo botda o‘z yoshlar yetakchisiga yozadi. Navbatdagi xabar qayerga borishi `ytRejim`da turadi:
 *   yoz — yetakchiga xabar, mur:ariza | mur:taklif | mur:shikoyat — yangi murojaat, t:ID — shu suhbatga javob.
 * Rejim 30 daqiqa yozilmasa yoki Kengash xodimi yozsa o‘chadi (yozish.ts): keyin yozilgani odatdagidek Kengash xodimlariga boradi.
 */
export const YETAKCHIM_BUYRUQ = /^\/yetakchim(?:@\w+)?\s*$|^(?:mening )?yetakchim(?:ga yozish)?$/i
const MUDDAT = 30 * 60_000
const MAVZULAR: Mavzu[] = ['ariza', 'taklif', 'shikoyat']

type Tugma = { text: string; callback_data?: string; url?: string; web_app?: { url: string } }
const ayt = (chat: TgChat, text: string, tugmalar: Tugma[] = []) => tg('sendMessage', { chat_id: chat.chatId, text, link_preview_options: { is_disabled: true }, ...(tugmalar.length ? { reply_markup: { inline_keyboard: tugmalar.map((t) => [t]) } } : {}) })
const TUGAT: Tugma = { text: 'Suhbatni yakunlash', callback_data: 'y:tugat' }

const rejimQoy = async (id: number, rejim: string | null) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "yt_rejim" = ${rejim}, "yt_rejim_at" = ${rejim ? new Date().toISOString() : null}::timestamptz WHERE "id" = ${id}`))
const rejimi = (c: TgChat) => (c.ytRejim && c.ytRejimAt && Date.now() - new Date(c.ytRejimAt).getTime() < MUDDAT ? c.ytRejim : null)

/** Yetakchining bosh menyusi: hammasi Telegram ichida, saytga alohida kirish shart emas */
async function yetakchiMenyu(chat: TgChat, y: Officer): Promise<void> {
  const n = await sonlar(y)
  const l = [n.xabar && `O‘qilmagan suhbat: ${n.xabar}`, n.murojaat && `Javob kutayotgan murojaat: ${n.murojaat}`, n.koordinator && `Koordinatorlik arizasi: ${n.koordinator}`, n.bosqich && `Bosqich arizasi: ${n.bosqich}`].filter(Boolean)
  await kabinetMenyusi(chat.chatId)
  await ayt(chat, `Yoshlar yetakchisi kabineti\n${y.place}\n\n${l.length ? l.join('\n') : 'Yangi xabar va ariza yo‘q.'}`, [
    kabinetTugmasi('Kabinetni ochish'),
    ...((await materialYoqilgan()) ? [kabinetTugmasi('Yangi material', `${SITE}/uz/yetakchi/materiallar`)] : []),
    kabinetTugmasi('A’zolar', `${SITE}/uz/yetakchi/azolar`),
    kabinetTugmasi('Murojaatlar', `${SITE}/uz/yetakchi/murojaatlar`),
    kabinetTugmasi('E’lon yuborish', `${SITE}/uz/yetakchi/elon`),
  ])
}
/** Yozish maydoni yonidagi doimiy tugma. Panelga bog‘langan xodimda “Panel” tugmasi turadi, u almashtirilmaydi */
export async function kabinetMenyusi(chatId: string): Promise<void> {
  if (!SITE.startsWith('https://') || (await xodimTop(chatId))) return
  await tg('setChatMenuButton', { chat_id: chatId, menu_button: { type: 'web_app', text: 'Kabinet', web_app: { url: `${SITE}/uz/yetakchi` } } }).catch((e) => logError('yetakchim', e))
}

/** A’zo va uning yetakchisi; topilmasa — odamga sababi aytiladi */
async function juftlik(chat: TgChat): Promise<{ a: Membership; y: Officer } | null> {
  const a = await azoByChat(chat.id)
  if (!a) {
    await ayt(chat, 'Bu bo‘lim oliy ta’lim tashkilotida o‘qiyotgan, amaldagi guvohnomasi bor a’zolar uchun. Savolingizni shu yerga yozing, Kengash xodimlari javob beradi.')
    return null
  }
  const y = await amaldagiYetakchi(a.place)
  if (!y || !yetakchiChati(y)) {
    await ayt(chat, `${a.place} yoshlar yetakchisi hali kabinetga ulanmagan. Savolingizni shu yerga yozing, Kengash xodimlari javob beradi.`)
    return null
  }
  if (yetakchiChati(y) === chat.id) {
    await ayt(chat, 'Siz shu tashkilotning yoshlar yetakchisisiz. A’zolaringizning xabarlari kabinetingizda va shu yerda ko‘rinadi.')
    return null
  }
  return { a, y }
}

export async function yetakchimMenyu(chat: TgChat): Promise<void> {
  await rejimQoy(chat.id, null)
  const men = await yetakchiByChat(chat.id)
  if (men) return yetakchiMenyu(chat, men)
  if ((await materialYoqilgan()) && (await muallifByChat(chat.id))) await ayt(chat, 'Siz tashkilotingiz uchun material tayyorlaysiz.', [kabinetTugmasi('Materiallarni ochish', `${SITE}/uz/yetakchi/materiallar`)])
  const j = await juftlik(chat)
  if (!j) return
  await ayt(chat, `Yoshlar yetakchingiz: ${j.y.name}\n${j.a.place}\n\nNima qilmoqchisiz?`, [
    { text: 'Yetakchimga yozish', callback_data: 'y:yoz' },
    { text: 'Murojaat yuborish', callback_data: 'y:mur' },
    chat.ytElonYoq ? { text: 'E’lonlarni yoqish', callback_data: 'y:elon:ha' } : { text: 'E’lonlarni o‘chirish', callback_data: 'y:elon:yoq' },
  ])
}

/** Xabar ostidagi tugmalar */
export async function yetakchimTugma(chat: TgChat, data: string): Promise<void> {
  if (data === 'y:tugat') {
    await rejimQoy(chat.id, null)
    return void (await ayt(chat, 'Suhbat yakunlandi. Yetakchingizga yana yozish uchun /yetakchim buyrug‘ini yuboring. Shu yerga yozganlaringizga endi Kengash xodimlari javob beradi.'))
  }
  const elon = /^y:elon:(ha|yoq)$/.exec(data)
  if (elon) {
    await (await db()).update({ collection: 'tg-chats', id: chat.id, data: { ytElonYoq: elon[1] === 'yoq' }, overrideAccess: true })
    return void (await ayt(chat, elon[1] === 'yoq' ? 'Yetakchingizning e’lonlari endi kelmaydi. Qayta yoqish uchun /yetakchim buyrug‘ini yuboring.' : 'E’lonlar yoqildi.'))
  }
  const t = /^y:t:(\d{1,9})$/.exec(data)
  if (t) {
    const s = await (await db()).findByID({ collection: 'leader-threads', id: Number(t[1]), depth: 0, overrideAccess: true, disableErrors: true })
    if (!s || s.chat !== chat.id) return
    await rejimQoy(chat.id, `t:${s.id}`)
    return void (await ayt(chat, 'Javobingizni yozing.', [TUGAT]))
  }
  const j = await juftlik(chat)
  if (!j) return
  if (data === 'y:yoz') {
    await rejimQoy(chat.id, 'yoz')
    return void (await ayt(chat, `Xabaringizni yozing. Uni ${j.y.name} o‘qiydi, telefon raqamingiz unga ko‘rinmaydi.\n\nZarur bo‘lganda yozishmani Kengash administratori ham ko‘ra oladi.`, [TUGAT]))
  }
  if (data === 'y:mur') return void (await ayt(chat, 'Murojaat turini tanlang.\n\nMurojaat yoshlar yetakchingizga boradi. Yetakchining o‘zi haqida yoki Kengashga yozmoqchi bo‘lsangiz, saytdagi “Elektron murojaat” bo‘limidan foydalaning.', MAVZULAR.map((v) => ({ text: mavzuNomi(v), callback_data: `y:mur:${v}` }))))
  const m = /^y:mur:(\w+)$/.exec(data)
  if (m && MAVZULAR.includes(m[1] as Mavzu)) {
    await rejimQoy(chat.id, `mur:${m[1]}`)
    await ayt(chat, `${mavzuNomi(m[1])} matnini bitta xabarda yozing: nima bo‘lgani va nima so‘rayotganingizni ko‘rsating.\n\nTelefon raqamingiz yetakchiga ko‘rinmaydi. Zarur bo‘lsa, murojaat Kengashga uzatiladi.`, [{ text: 'Bekor qilish', callback_data: 'y:tugat' }])
  }
}

type Kelgan = { key: string; javobga?: string; m: Mazmun }
/**
 * Shaxsiy suhbatda kelgan xabar yetakchi–a’zo yozishmasiga tegishlimi. Tegishli bo‘lsa — true:
 * u Kengashning umumiy yozishmalariga tushmaydi.
 */
export async function yetakchimXabari(chat: TgChat, x: Kelgan): Promise<boolean> {
  const payload = await db()
  // 1) yetkazilgan nusxaga javob (Reply): yetakchi ham, a’zo ham shunday yozishi mumkin
  if (x.javobga) {
    const n = (await payload.find({ collection: 'leader-messages', where: { copy: { equals: x.javobga } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    const t = n ? await payload.findByID({ collection: 'leader-threads', id: n.thread as number, depth: 1, overrideAccess: true, disableErrors: true }) : null
    if (t) return n.dir === 'azo' ? yetakchiJavobi(chat, t, x) : azoJavobi(chat, t, x)
    // Kengash yoki botning yozib qo‘yilgan xabariga javob: yetakchiga emas, Kengashga boradi
    if ((await payload.count({ collection: 'tg-messages', where: { and: [{ key: { equals: x.javobga } }, { dir: { equals: 'out' } }] }, overrideAccess: true })).totalDocs) {
      if (chat.ytRejim) await rejimQoy(chat.id, null)
      return false
    }
  }
  // 2) a’zo tugma bilan ochgan rejim
  const r = rejimi(chat)
  if (!r) return false
  if (r.startsWith('t:')) {
    const t = await payload.findByID({ collection: 'leader-threads', id: Number(r.slice(2)), depth: 1, overrideAccess: true, disableErrors: true })
    return t ? azoJavobi(chat, t, x) : false
  }
  const j = await juftlik(chat)
  if (!j) return (await rejimQoy(chat.id, null), true)
  if (rateLimited(chat.chatId, 'azo-yetakchiga')) return (await ayt(chat, 'Xabarlar soni ko‘p. Birozdan keyin yozing.'), true)
  if (r.startsWith('mur:')) {
    if (x.m.text.trim().length < 15) return (await ayt(chat, 'Murojaat matnini to‘liqroq yozing: kamida bitta gap.'), true)
    const t = await murojaatOch(j.y, j.a, r.slice(4) as Mavzu, x.m, x.key)
    await rejimQoy(chat.id, null)
    if (t) await ayt(chat, `Murojaatingiz yoshlar yetakchingizga yuborildi: ${j.y.name}. Javob shu yerga keladi.`)
    return true
  }
  const t = await yozishmaOch(j.y, j.a)
  if (!t) return false
  return azoJavobi(chat, t, x)
}

async function azoJavobi(chat: TgChat, t: LeaderThread, x: Kelgan): Promise<boolean> {
  if ((typeof t.chat === 'object' ? t.chat.id : t.chat) !== chat.id) return false
  const a = await azoByChat(chat.id)
  // a’zoligi tugagan yoki boshqa OTTga o‘tgan: eski yetakchisiga yozolmaydi
  if (!a || a.place !== t.place) {
    await rejimQoy(chat.id, null)
    await ayt(chat, 'Bu suhbat yopilgan. Hozirgi yetakchingizga yozish uchun /yetakchim buyrug‘ini yuboring.')
    return true
  }
  if (t.status === 'kengashda') {
    await rejimQoy(chat.id, null)
    await ayt(chat, 'Murojaatingiz Kengashga uzatilgan. Qo‘shimchangizni shu yerga yozing, Kengash xodimlari javob beradi.')
    return true
  }
  if (!(await oluvchi(t))) {
    await rejimQoy(chat.id, null)
    await ayt(chat, 'Tashkilotingiz yoshlar yetakchisi almashgan, bu suhbat yopildi. Hozirgi yetakchingizga yozish uchun /yetakchim buyrug‘ini yuboring.')
    return true
  }
  if (rateLimited(chat.chatId, 'azo-yetakchiga')) return (await ayt(chat, 'Xabarlar soni ko‘p. Birozdan keyin yozing.'), true)
  // ketma-ket yozilganda har safar “yuborildi” deyilmaydi
  const jim = t.lastDir === 'azo' && t.lastAt && Date.now() - new Date(t.lastAt).getTime() < 10 * 60_000
  const yangi = await azoYozdi(t, a, x.m, x.key)
  // bitta javob (Reply) suhbatni ochiq qoldirmaydi: faqat tugma bilan ochilgan suhbat davom etadi
  const r = rejimi(chat)
  if (r) await rejimQoy(chat.id, r)
  if (yangi && !jim) await (r ? ayt(chat, 'Xabar yetakchingizga yuborildi. Davom ettirib yozishingiz mumkin.', [TUGAT]) : ayt(chat, 'Xabar yetakchingizga yuborildi.'))
  return true
}

async function yetakchiJavobi(chat: TgChat, t: LeaderThread, x: Kelgan): Promise<boolean> {
  const y = await yetakchiByChat(chat.id)
  // yozishma faqat o‘z yetakchisiga, murojaat esa OTTning hozirgi yetakchisiga ochiq
  if (!y || y.place !== t.place || (t.kind === 'xabar' && (typeof t.leaderChat === 'object' ? t.leaderChat.id : t.leaderChat) !== chat.id)) return false
  if (t.status === 'kengashda') return (await ayt(chat, 'Bu murojaat Kengashga uzatilgan, unga Kengash javob beradi.'), true)
  if (rateLimited(String(y.id), 'yetakchi-yozish')) return (await ayt(chat, 'Xabarlar soni ko‘p. Birozdan keyin yozing.'), true)
  const r = await yetakchiYozdi(y, t, x.m, x.key)
  if (!r.takror) await ayt(chat, r.yopiq ? `Javob yuborilmadi: ${t.name} endi tashkilotingiz a’zosi emas.` : r.ok ? `Javob yuborildi: ${t.name}.` : `Javob yetkazilmadi: ${t.name} botni to‘xtatib qo‘ygan bo‘lishi mumkin.`).catch((e) => logError('yetakchim', e))
  return true
}
