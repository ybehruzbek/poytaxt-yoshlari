import 'server-only'

import { createHash } from 'node:crypto'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiYetakchi, muallifByChat, yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { raqamOl } from '@/lib/guvohnoma/lavozim'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { azoByChat, elonOluvchilar, type Odam, odamByChat, yetakchiChati } from '@/lib/yetakchi/azolar'
import { azoYozdi, kabinetTugmasi, type Mavzu, type Mazmun, mavzuNomi, murojaatOch, oluvchi, sonlar, raqamsiz, yetakchiYozdi, yozishmaOch } from '@/lib/yetakchi/suhbat'
import { ELON_FAYL_MAX, ELON_MAX, ELON_TUGADI, type ElonFayl, elonOch, elonTarqat, elonXabari } from '@/lib/yetakchi/elon'
import { ijroJavobi, murojaatchiYozdi } from '@/lib/yetakchi/ijro'
import type { LeaderThread, Officer, TgChat, TgMessage } from '@/payload-types'

import { tg } from './api'
import { yoriqnomaYubor } from './orin'
import { turi } from './oz-javob-turi'
import { xodimTop } from './panel'
import { xodimdami } from './savol'
import { chatYoz, db, drizzle } from './yozish'

/**
 * A’zo botda o‘z yoshlar yetakchisiga yozadi. Navbatdagi xabar qayerga borishi `ytRejim`da turadi:
 *   yoz — yetakchiga xabar, a:ID — Kengash yetakchiga yo‘naltirgan murojaat bo‘yicha javob, elon — yetakchi hamma a’zosiga xabar yozmoqda,
 *   mur:ariza | mur:taklif | mur:shikoyat — yangi murojaat, t:ID — shu suhbatga javob,
 *   x:ID — yetakchi uning ma’lumotini tahrirladi, birinchi javobi bir sutkagacha shu suhbatga boradi.
 * Rejim 30 daqiqa yozilmasa yoki Kengash xodimi yozsa o‘chadi (yozish.ts): keyin yozilgani odatdagidek Kengash xodimlariga boradi.
 */
export const YETAKCHIM_BUYRUQ = /^\/yetakchim(?:@\w+)?\s*$|^(?:mening )?yetakchim(?:ga yozish)?$/i
const MUDDAT = 30 * 60_000
const TAHRIR_MUDDATI = 24 * 60 * 60_000
const MAVZULAR: Mavzu[] = ['ariza', 'taklif', 'shikoyat']

type Tugma = { text: string; callback_data?: string; url?: string; web_app?: { url: string } }
const ayt = (chat: TgChat, text: string, tugmalar: Tugma[] = []) => tg('sendMessage', { chat_id: chat.chatId, text, link_preview_options: { is_disabled: true }, ...(tugmalar.length ? { reply_markup: { inline_keyboard: tugmalar.map((t) => [t]) } } : {}) })
/** Ish bajarilib bo‘lgandan keyingi tasdiq. U yetib bormasa, xato qaytmaydi: aks holda Telegram xabarni qayta yuborib, u endi Kengashga tushib qolardi */
const aytJim = (...a: Parameters<typeof ayt>) => ayt(...a).catch((e) => logError('yetakchim', e))
const TUGAT: Tugma = { text: 'Suhbatni yakunlash', callback_data: 'y:tugat' }

const rejimQoy = async (id: number, rejim: string | null) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "yt_rejim" = ${rejim}, "yt_rejim_at" = ${rejim ? new Date().toISOString() : null}::timestamptz WHERE "id" = ${id}`))
const rejimi = (c: TgChat) => (c.ytRejim && c.ytRejimAt && Date.now() - new Date(c.ytRejimAt).getTime() < (c.ytRejim.startsWith('x:') ? TAHRIR_MUDDATI : MUDDAT) ? c.ytRejim : null)

/** A’zo hozir yozgani yetakchiga boradigan holatdami */
export const yetakchiSuhbati = (c: TgChat) => {
  const r = rejimi(c)
  return !!r && r !== 'elon'
}
/** Kod yoki telefon raqamining o‘zi yozilgan: yetakchiga ko‘rsatilmaydi. Guvohnoma raqami bunga kirmaydi */
const raqammi = (s: string) => {
  const t = turi(s)
  return t === 'kod' ? 'kod' : t === 'raqam' && !raqamOl(s) ? 'raqam' : null
}
const shaxsiyRaqam = (m: Mazmun) => (m.fayl ? null : raqammi(m.text))
/** Fayl yetkaziladi, lekin izohi telefon raqami yoki kodning o‘zi bo‘lsa, izoh yopiladi */
const izohYop = (m: Mazmun): Mazmun => (m.fayl && raqammi(m.text) ? { ...m, text: raqamsiz(m.text) } : m)
const RAQAM_BORMADI = 'Bu xabar yoshlar yetakchisiga yuborilmadi: telefon raqami va tasdiqlash kodi unga ko‘rsatilmaydi. Savolingizni so‘z bilan yozing.'

/** Yetakchining bosh menyusi: hammasi Telegram ichida, saytga alohida kirish shart emas */
async function yetakchiMenyu(chat: TgChat, y: Officer): Promise<void> {
  const n = await sonlar(y)
  const l = [n.xabar && `O‘qilmagan suhbat: ${n.xabar}`, n.murojaat && `Javob kutayotgan murojaat: ${n.murojaat}`, n.koordinator && `Koordinatorlik arizasi: ${n.koordinator}`, n.bosqich && `Bosqich arizasi: ${n.bosqich}`].filter(Boolean)
  await kabinetMenyusi(chat.chatId)
  await ayt(chat, `Yoshlar yetakchisi kabineti\n${y.place}\n\n${l.length ? l.join('\n') : 'Yangi xabar va ariza yo‘q.'}`, [
    kabinetTugmasi('Kabinetni ochish'),
    ...((await materialYoqilgan()) ? [kabinetTugmasi('Yangi material', `${SITE}/uz/yetakchi/materiallar`)] : []),
    { text: 'Hamma a’zoga xabar yuborish', callback_data: 'y:e' },
    kabinetTugmasi('A’zolar', `${SITE}/uz/yetakchi/azolar`),
    kabinetTugmasi('Murojaatlar', `${SITE}/uz/yetakchi/murojaatlar`),
    { text: 'Yo‘riqnoma', callback_data: 'y:yoriq' },
  ])
}
/** Yozish maydoni yonidagi doimiy tugma. Panelga bog‘langan xodimda “Panel” tugmasi turadi, u almashtirilmaydi */
export async function kabinetMenyusi(chatId: string): Promise<void> {
  if (!SITE.startsWith('https://') || (await xodimTop(chatId))) return
  await tg('setChatMenuButton', { chat_id: chatId, menu_button: { type: 'web_app', text: 'Kabinet', web_app: { url: `${SITE}/uz/yetakchi` } } }).catch((e) => logError('yetakchim', e))
}

/** Yetakchi guvohnomasi bekor qilinsa, tugma umumiysiga — a’zo kabinetiga qaytadi */
export async function menyuTikla(chatId: string): Promise<void> {
  if (!SITE.startsWith('https://') || (await xodimTop(chatId))) return
  await tg('setChatMenuButton', { chat_id: chatId, menu_button: { type: 'default' } }).catch((e) => logError('yetakchim', e))
}

/** A’zo (yoki a’zoligi yo‘q koordinator) va uning yetakchisi; topilmasa — odamga sababi aytiladi. Murojaat faqat a’zo nomidan ochiladi */
async function juftlik(chat: TgChat, faqatAzo = false): Promise<{ a: Odam; y: Officer } | null> {
  const o = await odamByChat(chat.id)
  const a = o && (o.id || !faqatAzo) ? o : null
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
    ...(j.a.id ? [{ text: 'Murojaat yuborish', callback_data: 'y:mur' }, chat.ytElonYoq ? { text: 'E’lonlarni yoqish', callback_data: 'y:elon:ha' } : { text: 'E’lonlarni o‘chirish', callback_data: 'y:elon:yoq' }] : []),
  ])
}

/** Xabar ostidagi tugmalar */
export async function yetakchimTugma(chat: TgChat, data: string): Promise<void> {
  if (data === 'y:tugat') {
    await rejimQoy(chat.id, null)
    return void (await ayt(chat, 'Suhbat yakunlandi. Yetakchingizga yana yozish uchun /yetakchim buyrug‘ini yuboring. Shu yerga yozganlaringizga endi Kengash xodimlari javob beradi.'))
  }
  if (data === 'y:yoriq') return (await yetakchiByChat(chat.id)) ? yoriqnomaYubor(chat.id) : undefined
  const elon = /^y:elon:(ha|yoq)$/.exec(data)
  if (elon) {
    await chatYoz(chat.id, { ytElonYoq: elon[1] === 'yoq' })
    return void (await ayt(chat, elon[1] === 'yoq' ? 'Yetakchingizning e’lonlari endi kelmaydi. Qayta yoqish uchun /yetakchim buyrug‘ini yuboring.' : 'E’lonlar yoqildi.'))
  }
  const t = /^y:t:(\d{1,9})$/.exec(data)
  if (t) {
    const s = await (await db()).findByID({ collection: 'leader-threads', id: Number(t[1]), depth: 0, overrideAccess: true, disableErrors: true })
    if (!s || s.chat !== chat.id) return
    await rejimQoy(chat.id, `t:${s.id}`)
    return void (await ayt(chat, 'Javobingizni yozing.', [TUGAT]))
  }
  const ij = /^y:a:(\d{1,9})$/.exec(data)
  if (ij) {
    await rejimQoy(chat.id, `a:${ij[1]}`)
    return void (await ayt(chat, 'Javobingizni yozing. Uni murojaatingiz bo‘yicha ishlayotgan yoshlar yetakchisi o‘qiydi.', [TUGAT]))
  }
  if (data === 'y:e' || data.startsWith('y:e:')) return elonTugma(chat, data.slice(4))
  const j = await juftlik(chat, data.startsWith('y:mur'))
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

/** `elonga` — yetakchining e’loniga javob (Reply) yozilgan */
type Kelgan = { key: string; javobga?: string; elonga?: boolean; /** albom raqami */ albom?: string; m: Mazmun }
/**
 * Shaxsiy suhbatda kelgan xabar yetakchi–a’zo yozishmasiga tegishlimi. Tegishli bo‘lsa — true:
 * u Kengashning umumiy yozishmalariga tushmaydi.
 */
export async function yetakchimXabari(chat: TgChat, x: Kelgan): Promise<boolean> {
  // albomning birinchi fayli e’longa olingan: qolganlari Kengashga xabar bo‘lib ketmasin
  if (x.albom && olinganAlbom.has(`${chat.id}:${x.albom}`)) return true
  const ak = x.albom ? `${chat.id}:${x.albom}` : ''
  const ochilgan = ak ? murojaatAlbomi.get(ak) : undefined
  if (ochilgan) return albomDavomi(ochilgan, x)
  const payload = await db()
  // 1) yetkazilgan nusxaga javob (Reply): yetakchi ham, a’zo ham shunday yozishi mumkin
  if (x.javobga) {
    const n = (await payload.find({ collection: 'leader-messages', where: { copy: { equals: x.javobga } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    const t = n ? await payload.findByID({ collection: 'leader-threads', id: n.thread as number, depth: 1, overrideAccess: true, disableErrors: true }) : null
    if (t) return n.dir === 'azo' ? yetakchiJavobi(chat, t, x) : azoJavobi(chat, t, x)
    // Kengash yo‘naltirgan murojaat: yetakchi va murojaatchi ham Reply bilan yozishadi
    const men = await yetakchiByChat(chat.id)
    const qadam = !men && shaxsiyRaqam(x.m) && (await payload.count({ collection: 'appeal-steps', where: { copy: { equals: x.javobga } }, overrideAccess: true })).totalDocs
    if (qadam) return (await ayt(chat, RAQAM_BORMADI), true)
    const ij = await ijroJavobi(chat, x.javobga, men ? x.m : izohYop(x.m), x.key, men)
    if (ij) {
      if (ij !== true && ij.message) await ayt(chat, ij.message)
      else if (ij === true && !men) await ayt(chat, 'Xabaringiz yoshlar yetakchisiga yuborildi.')
      return true
    }
    // e’longa javob: a’zo yetakchisi bilan suhbatni davom ettiradi
    if (x.elonga && !men) {
      const j = await juftlik(chat)
      const t = j && (await yozishmaOch(j.y, j.a))
      return t ? azoJavobi(chat, t, x) : !j
    }
    // Kengash yoki botning yozib qo‘yilgan xabariga javob: yetakchiga emas, Kengashga boradi
    // yetakchining tahriri bilan birga yuborilgan yangi guvohnomaga yozilgan javob esa yetakchiga boradi
    const bot = (await payload.find({ collection: 'tg-messages', where: { and: [{ key: { equals: x.javobga } }, { dir: { equals: 'out' } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    const tahrir = bot && (await tahrirdanKeyin(chat, x, bot))
    if (tahrir) return azoJavobi(chat, tahrir, x)
    if (bot && !(await tahrirFayli(chat, bot))) {
      if (chat.ytRejim) await rejimQoy(chat.id, null)
      return false
    }
  }
  // 2) a’zo tugma bilan ochgan rejim
  const r = rejimi(chat)
  if (!r) {
    const tahrir = await tahrirdanKeyin(chat, x)
    if (!tahrir) return false
    // suhbat ochiq qoladi: “Suhbatni yakunlash” tugmasi bilan Kengashga qaytadi
    const davomi = { ytRejim: `t:${tahrir.id}`, ytRejimAt: new Date().toISOString() }
    await rejimQoy(chat.id, davomi.ytRejim)
    return azoJavobi({ ...chat, ...davomi }, tahrir, x)
  }
  if (r === 'elon') return elonMatni(chat, x)
  // saytga yoziladigan kod yetakchiga bormaydi: uni qayerga kiritishni bot o‘zi aytadi (oz-javob.ts)
  const shaxsiy = shaxsiyRaqam(x.m)
  if (shaxsiy === 'kod') return false
  if (shaxsiy && !r.startsWith('x:')) return (await ayt(chat, RAQAM_BORMADI, [TUGAT]), true)
  if (r.startsWith('x:')) {
    // kod, telefon raqami yoki rahmat yetakchiga bormaydi, bot o‘zi javob beradi
    if (!x.m.fayl && turi(x.m.text)) return false
    const t = await payload.findByID({ collection: 'leader-threads', id: Number(r.slice(2)), depth: 1, overrideAccess: true, disableErrors: true })
    const yaroqli = t && (await odamByChat(chat.id, t.place, true)) && (await oluvchi(t))
    // yetakchi almashgan yoki odam tashkilotdan chiqqan: xabar yo‘qolmaydi, Kengashga boradi
    if (!yaroqli) return (await rejimQoy(chat.id, null), false)
    const davomi = { ytRejim: `t:${t.id}`, ytRejimAt: new Date().toISOString() }
    await rejimQoy(chat.id, davomi.ytRejim)
    return azoJavobi({ ...chat, ...davomi }, t, x)
  }
  if (r.startsWith('a:')) {
    if (rateLimited(chat.chatId, 'azo-yetakchiga')) return (await ayt(chat, 'Xabarlar soni ko‘p. Birozdan keyin yozing.'), true)
    if (await murojaatchiYozdi(chat, Number(r.slice(2)), izohYop(x.m), x.key)) {
      await rejimQoy(chat.id, r)
      return (await ayt(chat, 'Xabaringiz yoshlar yetakchisiga yuborildi. Davom ettirib yozishingiz mumkin.', [TUGAT]), true)
    }
    await rejimQoy(chat.id, null) // murojaat yopilgan yoki Kengashga qaytgan: xabar Kengashga boradi
    return false
  }
  if (r.startsWith('t:')) {
    const t = await payload.findByID({ collection: 'leader-threads', id: Number(r.slice(2)), depth: 1, overrideAccess: true, disableErrors: true })
    return t ? azoJavobi(chat, t, x) : false
  }
  const j = await juftlik(chat, r.startsWith('mur:'))
  if (!j) return (await rejimQoy(chat.id, null), true)
  // albom fayllari deyarli bir vaqtda keladi: shu tekshiruv bilan pastdagi belgilash orasida kutish yo‘q
  const shuAlbom = ak ? murojaatAlbomi.get(ak) : undefined
  if (shuAlbom) return albomDavomi(shuAlbom, x)
  if (rateLimited(chat.chatId, 'azo-yetakchiga')) return (await ayt(chat, 'Xabarlar soni ko‘p. Birozdan keyin yozing.'), true)
  if (r.startsWith('mur:')) {
    const al: Albom = { a: j.a, matn: x.m.text, ish: Promise.resolve(null) }
    al.ish = (async () => {
      // albomning izohi boshqa faylida bo‘lishi mumkin: u yetib kelguncha biroz kutiladi
      if (ak && al.matn.trim().length < 15) await new Promise((q) => setTimeout(q, 1500))
      if (al.matn.trim().length < 15) return (await ayt(chat, 'Murojaat matnini to‘liqroq yozing: kamida bitta gap.'), null)
      al.olindi = al.matn
      const t = await murojaatOch(j.y, j.a, r.slice(4) as Mavzu, izohYop({ ...x.m, text: al.matn }), x.key)
      await rejimQoy(chat.id, null)
      return t
    })()
    if (ak) {
      murojaatAlbomi.set(ak, al)
      if (murojaatAlbomi.size > 200) murojaatAlbomi.delete(murojaatAlbomi.keys().next().value!)
    }
    const t = await al.ish.catch((e) => {
      murojaatAlbomi.delete(ak)
      throw e
    })
    if (t) await aytJim(chat, `Murojaatingiz yoshlar yetakchingizga yuborildi: ${j.y.name}. Javob shu yerga keladi.`)
    return true
  }
  const t = await yozishmaOch(j.y, j.a)
  if (!t) return false
  return azoJavobi(chat, t, x)
}

/** Murojaatga yuborilgan albom: birinchi fayl murojaatni ochadi, qolganlari Kengashga emas, shu murojaatga qo‘shiladi */
type Albom = { a: Odam & { place: string }; matn: string; /** murojaat matni qilib olingan izoh */ olindi?: string; ish: Promise<LeaderThread | null> }
const murojaatAlbomi = new Map<string, Albom>()
async function albomDavomi(al: Albom, x: Kelgan): Promise<boolean> {
  if (al.olindi === undefined && x.m.text.length > al.matn.length) al.matn = x.m.text
  const t = await al.ish
  if (t) await azoYozdi(t, al.a, izohYop({ ...x.m, text: x.m.text === al.olindi ? '' : x.m.text }), x.key)
  return true
}

/**
 * 2026-yil 30-dekabrdagi yangilanishgacha yetakchining tahriri haqidagi xabarda “shu yerga yozing” deyilgan: birinchi javob yoki o‘sha xabarga
 * yozilgan Reply yetakchiga boradi. Yangi xabarlar yozishmaga o‘zi bog‘lanadi (`copy`), ular bu yerda hisobga olinmaydi.
 */
async function tahrirdanKeyin(chat: TgChat, x: Kelgan, bot?: TgMessage): Promise<LeaderThread | null> {
  if (bot ? !!bot.by : (!x.m.fayl && !!turi(x.m.text)) || (await xodimdami(chat))) return null
  const q = await (await drizzle()).execute(sql`SELECT n."text" FROM "tg_messages" n WHERE n."chat_id" = ${chat.id} AND n."dir" = 'out' AND n."by" IS NULL AND n."created_at" > now() - interval '3 days'
      AND n."text" LIKE 'Yoshlar yetakchingiz % yangiladi:%' AND NOT EXISTS (SELECT 1 FROM "leader_messages" l WHERE l."copy" = n."key")
      AND ${bot ? sql`n."id" = ${bot.id}` : sql`NOT EXISTS (SELECT 1 FROM "tg_messages" i WHERE i."chat_id" = n."chat_id" AND i."id" > n."id" AND (i."dir" = 'in' OR i."by" IS NOT NULL))
        AND NOT EXISTS (SELECT 1 FROM "leader_messages" z JOIN "leader_threads" t ON t."id" = z."thread_id" WHERE t."chat_id" = n."chat_id" AND z."dir"::text = 'azo' AND z."created_at" > n."created_at")`} ORDER BY n."id" DESC LIMIT 1`)
  if (!q.rows.length) return null
  const o = await odamByChat(chat.id, undefined, true)
  const y = o && (await amaldagiYetakchi(o.place))
  // tahrirni hozirgi yetakchining o‘zi qilgan bo‘lsagina: boshqa tashkilot yoki almashgan yetakchiga ketmaydi, Kengashga boradi
  if (!o || !y || !String(q.rows[0].text).startsWith(`Yoshlar yetakchingiz ${y.name} Siz`)) return null
  const t = await yozishmaOch(y, o)
  return t && (await oluvchi(t)) ? t : null
}

/** Shu fayl yetakchining oxirgi tahriri haqidagi xabar bilan birga ketganmi: botning boshqa xabarlariga javob yetakchiga bormaydi */
async function tahrirFayli(chat: TgChat, bot: TgMessage): Promise<boolean> {
  const r = rejimi(chat)
  if (bot.by || !bot.fileName || !r?.startsWith('x:')) return false
  const q = await (await drizzle()).execute(sql`SELECT 1 FROM "leader_messages" l JOIN "tg_messages" n ON n."key" = l."copy"
    WHERE l."id" = (SELECT max("id") FROM "leader_messages" WHERE "thread_id" = ${Number(r.slice(2))} AND "dir"::text = 'tizim') AND n."chat_id" = ${chat.id}
      AND ${bot.id} >= n."id" AND ${bot.createdAt}::timestamptz <= l."created_at"`)
  return !!q.rows.length
}

async function azoJavobi(chat: TgChat, t: LeaderThread, x: Kelgan): Promise<boolean> {
  if ((typeof t.chat === 'object' ? t.chat.id : t.chat) !== chat.id) return false
  if (shaxsiyRaqam(x.m)) return (await ayt(chat, RAQAM_BORMADI), true)
  const a = t.kind === 'murojaat' ? await azoByChat(chat.id) : await odamByChat(chat.id, t.place, true)
  // a’zoligi tugagan yoki boshqa OTTga o‘tgan: eski yetakchisiga yozolmaydi
  if (!a?.place || a.place !== t.place) {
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
  const yangi = await azoYozdi(t, { ...a, place: a.place }, izohYop(x.m), x.key)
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

/* ---------- yetakchi: hamma a’zoga birdan ---------- */

/** E’longa olingan albomlar (oxirgi 200 tasi) */
const olinganAlbom = new Set<string>()
const albomQoy = (k: string) => {
  olinganAlbom.add(k)
  if (olinganAlbom.size > 200) olinganAlbom.delete(olinganAlbom.values().next().value!)
}

/** Tugma aynan o‘zi turgan ko‘rinishdagi xabarni yuboradi: eski tugma keyin yozilgan qoralamani yubormaydi */
const qoralamaIzi = (matn: string, f?: unknown) => createHash('sha256').update(`${matn}|${(f as ElonFayl | null)?.id ?? ''}`).digest('hex').slice(0, 8)
/** Tugmalar: y:e — yozishni boshlash, y:e:ha:IZ — yuborish, y:e:yoq — bekor qilish */
async function elonTugma(chat: TgChat, amal: string): Promise<void> {
  const y = await yetakchiByChat(chat.id)
  if (!y) return void (await ayt(chat, 'Bu amal faqat amaldagi yoshlar yetakchisi uchun.'))
  if (amal === 'yoq') {
    await qoralamaQoy(chat.id, null)
    return void (await ayt(chat, 'Xabar yuborilmadi.'))
  }
  if (amal === 'ha' || amal.startsWith('ha:')) {
    if (typeof chat.ytQoralama === 'string' && amal !== `ha:${qoralamaIzi(chat.ytQoralama, chat.ytFayl)}`) return void (await ayt(chat, 'Bu tugma eskirgan: xabar yuborilmadi. Oxirgi yozgan xabaringiz ostidagi tugmani bosing yoki uni qayta yozing.', [{ text: 'Hamma a’zoga xabar yuborish', callback_data: 'y:e' }]))
    // qoralama bitta amal bilan olinadi: tugma ikki marta bosilsa, ikkinchisi bo‘sh topadi
    const r = await (await drizzle()).execute(sql`UPDATE "tg_chats" c SET "yt_qoralama" = NULL, "yt_fayl" = NULL, "yt_rejim" = NULL FROM (SELECT "id", "yt_qoralama", "yt_fayl" FROM "tg_chats" WHERE "id" = ${chat.id} FOR UPDATE) e WHERE c."id" = e."id" AND e."yt_qoralama" = ${chat.ytQoralama ?? null} RETURNING e."yt_qoralama" AS matn, e."yt_fayl" AS fayl`)
    const matn = r.rows[0]?.matn as string | undefined
    if (matn === undefined) return void (await ayt(chat, 'Yuboriladigan xabar topilmadi. Uni qayta yozing.', [{ text: 'Hamma a’zoga xabar yuborish', callback_data: 'y:e' }]))
    const e = await elonOch(y, matn, (r.rows[0].fayl as ElonFayl | null) ?? null)
    if (!e) return void (await ayt(chat, ELON_TUGADI))
    await aytJim(chat, `Xabar ${e.total ?? 0} kishiga yuborilmoqda.\n\nJavob yozganlar shu yerda va kabinetingizning “Xabarlar” bo‘limida ko‘rinadi.`, [kabinetTugmasi('Javoblarni ko‘rish', `${SITE}/uz/yetakchi/xabarlar`)])
    void elonTarqat(e.id).catch((x) => logError('yetakchi-elon', x))
    return
  }
  const soni = (await elonOluvchilar(y.place, chat.id)).length
  if (!soni) return void (await ayt(chat, 'Telegrami ulangan a’zolaringiz hali yo‘q.'))
  await rejimQoy(chat.id, 'elon')
  await ayt(chat, `Xabar matnini yozing yoki izohi bilan bitta rasm, video yoxud hujjat yuboring. U ${soni} ta a’zo va koordinatoringizga birdan boradi.\n\nYuborishdan oldin xabarni yana bir marta ko‘rsataman.`, [{ text: 'Bekor qilish', callback_data: 'y:e:yoq' }])
}
const qoralamaQoy = async (id: number, matn: string | null, fayl: ElonFayl | null = null) => void (await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "yt_qoralama" = ${matn}, "yt_fayl" = ${fayl ? JSON.stringify(fayl) : null}::jsonb, "yt_rejim" = NULL, "yt_rejim_at" = NULL WHERE "id" = ${id}`))

async function elonMatni(chat: TgChat, x: Kelgan): Promise<boolean> {
  const y = await yetakchiByChat(chat.id)
  if (!y) return (await rejimQoy(chat.id, null), false)
  const text = x.m.text.trim()
  const BEKOR: Tugma = { text: 'Bekor qilish', callback_data: 'y:e:yoq' }
  const f = x.m.fayl
  if (f) {
    if (f.tur === 'ovoz') return (await ayt(chat, 'Ovozli xabar hammaga yuborilmaydi. Matn yozing yoki rasm, video, hujjat yuboring.', [BEKOR]), true)
    if (text.length > ELON_FAYL_MAX) return (await ayt(chat, `Fayl izohi ${ELON_FAYL_MAX} belgidan oshmasin. Hozir: ${text.length}.`, [BEKOR]), true)
    const fayl: ElonFayl = { id: f.id, nom: f.nom, tur: f.tur }
    if (x.albom) albomQoy(`${chat.id}:${x.albom}`)
    try {
      // a’zolar aynan shuni ko‘radi: yuborib bo‘lmaydigan fayl (masalan, dumaloq video) shu yerda bilinadi
      await tg(...elonXabari(chat.chatId, { place: y.place, leaderName: y.name, text }, fayl))
    } catch (e) {
      logError('yetakchi-elon', e)
      return (await ayt(chat, 'Bu faylni hammaga yuborib bo‘lmaydi. Rasm, oddiy video yoki hujjat yuboring.', [BEKOR]), true)
    }
    const n = (await elonOluvchilar(y.place, chat.id)).length
    await ayt(chat, `Yuqoridagi xabar ${n} kishiga yuborilsinmi? Yuborilgandan keyin qaytarib bo‘lmaydi.${x.albom ? '\n\nBir xabarda bitta fayl boradi: albomdan birinchisi olindi.' : ''}`, [{ text: 'Ha, yuborilsin', callback_data: `y:e:ha:${qoralamaIzi(text, fayl)}` }, { text: 'Qaytadan yozish', callback_data: 'y:e' }, BEKOR])
    await qoralamaQoy(chat.id, text, fayl)
    return true
  }
  if (text.length < 10) return (await ayt(chat, 'Xabarni to‘liqroq yozing: kamida 10 ta belgi.', [BEKOR]), true)
  if (text.length > ELON_MAX) return (await ayt(chat, `Xabar ${ELON_MAX} belgidan oshmasin. Hozir: ${text.length}.`, [BEKOR]), true)
  const soni = (await elonOluvchilar(y.place, chat.id)).length
  await ayt(chat, `Shu xabar ${soni} kishiga yuborilsinmi? Yuborilgandan keyin qaytarib bo‘lmaydi.\n\n${text}`, [{ text: 'Ha, yuborilsin', callback_data: `y:e:ha:${qoralamaIzi(text)}` }, { text: 'Matnni qayta yozish', callback_data: 'y:e' }, BEKOR])
  // ko‘rinish yetib borgandan keyin saqlanadi: yuborib bo‘lmasa, rejim ochiq qoladi va qayta kelgan xabar Kengashga tushmaydi
  await qoralamaQoy(chat.id, text)
  return true
}
