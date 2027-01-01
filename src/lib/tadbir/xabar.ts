import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { blokXatosi } from '@/lib/tgchat/blok'
import { botNomi, botYoqilgan, havolaBoshi, sekin, tg, TgXato, vaqtincha } from '@/lib/tgchat/api'
import { xavfsiz } from '@/lib/tgchat/xodim-matn'
import { chatYoz, db, drizzle, type Tugma, yoz } from '@/lib/tgchat/yozish'
import type { Meet, MeetPerson, TgChat } from '@/payload-types'

import { davomatVaqti, idsi, javobBer, keldi, kimligi, mosmi, navbatdan, ochYozuv, oluvchilar, tadbirOl, tokenEgasi, yozuvi } from './baza'
import { DOST, ZAL, zalKodiTogri } from './kod'

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || '').replace(/\/$/, '')
/** Haftasiga ko‘pi bilan shuncha tadbir taklifi: ortiqcha xabar odamni botni bloklashga undaydi, blok esa guvohnomani bekor qiladi */
export const HAFTALIK = 3
const TK = 'Asia/Tashkent'
export const kuni = (v: string) => new Date(v).toLocaleDateString('ru', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: TK })
export const soati = (v: string) => new Date(v).toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit', timeZone: TK })

const sahifa = (text: string, yol: string): Tugma => {
  const url = `${SITE}/uz${yol}`
  return url.startsWith('https://') ? { text, web_app: { url } } : { text, url }
}
export const tadbirYoli = (id: number) => `/ilova/tadbir/${id}`
/** Do‘st taklifi havolasi: botda ochiladi, chaqirgan odam shu belgidan aniqlanadi */
export const dostHavolasi = async (p: Pick<MeetPerson, 'token'>) => `${havolaBoshi()}/${await botNomi()}?start=d_${p.token}`
export const zalHavolasi = async (id: number, kod: string) => `${havolaBoshi()}/${await botNomi()}?start=k${id}_${kod}`
export const ulashMatni = (t: Pick<Meet, 'title' | 'start' | 'place'>) => `“${t.title}” tadbiriga boryapman, birga boramizmi? ${kuni(t.start)}, soat ${soati(t.start)}, ${t.place}.`
const ulash = async (t: Meet, p: MeetPerson): Promise<Tugma> => ({ text: 'Do‘stimni chaqiraman', url: `https://t.me/share/url?url=${encodeURIComponent(await dostHavolasi(p))}&text=${encodeURIComponent(ulashMatni(t))}` })

const vaqtJoy = (t: Meet) => `Vaqti: ${kuni(t.start)}, soat ${soati(t.start)}\nJoyi: ${xavfsiz(t.place)}`
async function yubor(chat: TgChat, text: string, tugmalar: Tugma[][] = []): Promise<void> {
  const m = await tg<{ message_id: number }>('sendMessage', { chat_id: chat.chatId, parse_mode: 'HTML', text, link_preview_options: { is_disabled: true }, ...(tugmalar.length ? { reply_markup: { inline_keyboard: tugmalar } } : {}) })
  await yoz(chat.id, { dir: 'out', text: text.replace(/<[^>]+>/g, ''), key: `${chat.chatId}:${m.message_id}` })
}
const javobTugmalari = (id: number): Tugma[][] => [[{ text: 'Boraman', callback_data: `e:b:${id}` }, { text: 'Borolmayman', callback_data: `e:x:${id}` }], [sahifa('Batafsil', tadbirYoli(id))]]
const chatOl = async (id: number): Promise<TgChat | null> => (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true })

/** Tadbir kartasi: taklif, do‘stining havolasi yoki /tadbirlar dan */
async function kartaYubor(chat: TgChat, t: Meet, bosh: string): Promise<void> {
  const mat = (t.text ?? '').trim()
  await yubor(chat, [`<b>${xavfsiz(bosh)}</b>`, `<b>${xavfsiz(t.title)}</b>`, ...(mat ? [xavfsiz(mat.length > 700 ? `${mat.slice(0, 700)}…` : mat)] : []), vaqtJoy(t)].join('\n\n'), javobTugmalari(t.id))
}

/** Bitta belgini faqat bir marta qo‘yadi: xabar ikki marta ketmaydi, server o‘rtada to‘xtasa ham */
async function band(id: number, belgi: string): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "meet_people" SET "sent" = COALESCE("sent", '') || ${belgi}, "updated_at" = now() WHERE "id" = ${id} AND position(${belgi} in COALESCE("sent", '')) = 0 RETURNING "id"`)
  return r.rows.length > 0
}
const belgiOl = async (id: number, belgi: string) => (await (await drizzle()).execute(sql`UPDATE "meet_people" SET "sent" = replace("sent", ${belgi}, ''), "updated_at" = now() WHERE "id" = ${id} AND position(${belgi} in COALESCE("sent", '')) > 0 RETURNING "id"`)).rows.length > 0
/** false — aloqa uzilgan, xabar bormagan: keyinroq qayta uriniladi. Bloklagan yoki topilmagan odamga qayta urinilmaydi */
async function xavfsizYubor(chat: number, f: (c: TgChat) => Promise<void>): Promise<boolean> {
  const c = await chatOl(chat)
  if (!c || c.blocked) return true
  await sekin() // hamma tarqatish bitta navbatda: Telegram chegarasidan oshmaydi, tasdiqlash kodlariga joy qoladi
  try {
    await f(c)
    return true
  } catch (e) {
    if (e instanceof TgXato && e.kod === 403) await blokXatosi(c.id, e).catch(() => null)
    else logError('tadbir-xabar', e)
    return !vaqtincha(e)
  }
}
/** Bir martalik xabar: aloqa uzilgan bo‘lsa, belgisi olinadi va keyingi daqiqada qayta yuboriladi */
async function birMarta(p: number, belgi: string, chat: number, f: (c: TgChat) => Promise<void>): Promise<boolean> {
  if (!(await band(p, belgi)) || (await xavfsizYubor(chat, f))) return true
  await belgiOl(p, belgi)
  return false
}
const soatHozir = () => Number(new Date().toLocaleString('en-GB', { hour: '2-digit', hour12: false, timeZone: TK }))
/** Ommaviy taklif faqat 9:00–21:00 da ketadi (lokal sinovda istalgan payt) */
export const taklifVaqti = () => process.env.NODE_ENV !== 'production' || (soatHozir() >= 9 && soatHozir() < 21)

const g = globalThis as { __tadbir?: Set<number>; __tadbirTaymer?: boolean }
const ketmoqda = (g.__tadbir ??= new Set())
const BIR_VAQTDA = 4
/** Taklifni tarqatadi. Qayta chaqirilsa, faqat hali bormaganlariga yuboradi */
export async function taklifTarqat(id: number): Promise<void> {
  if (!botYoqilgan() || ketmoqda.has(id)) return
  ketmoqda.add(id)
  try {
    const d = await drizzle()
    let t = await tadbirOl(id)
    if (!t?.inviteAt || t.inviteDone) return
    let i = 0
    let uzildi = 0
    // taklifi ketgan yoki o‘zi yozilgan odamlar qaytadan ko‘rib chiqilmaydi: uzilib, davom etganda ro‘yxat boshidan yurilmaydi
    const olgan = new Set((await d.execute(sql`SELECT "chat_id" FROM "meet_people" WHERE "meet_id" = ${id} AND ("status" <> 'taklif' OR position('t' in COALESCE("sent", '')) > 0)`)).rows.map((x) => Number(x.chat_id)))
    const navbat = (await oluvchilar(t)).filter((c) => !olgan.has(c))[Symbol.iterator]()
    let toxtadi = false
    // bir necha odamga yonma-yon tayyorlanadi, Telegramga esa umumiy tezlik bilan ketadi (sekin); bir odamga ikki marta bormasligini `band` ta’minlaydi
    const ishchi = async () => {
     for (const chat of navbat) {
      if (toxtadi) return
      // tarqatish paytida tadbir bekor qilinsa, ro‘yxat yopilsa yoki kech bo‘lsa, to‘xtaydi; vaqti yoki joyi o‘zgarsa, yangisi yuboriladi
      if (i++ % 25 === 0) t = await tadbirOl(id)
      if (t?.status !== 'ochiq' || new Date(t.start).getTime() < Date.now() || !taklifVaqti()) return void (toxtadi = true)
      const n = await d.execute(sql`SELECT count(*) n FROM "meet_people" WHERE "chat_id" = ${chat} AND "meet_id" <> ${id} AND position('t' in COALESCE("sent", '')) > 0 AND "created_at" > now() - interval '7 days'`)
      if (Number(n.rows[0].n) >= HAFTALIK) continue
      const p = await ochYozuv(id, chat)
      if (p.status !== 'taklif') continue
      const karta = t
      if (await birMarta(p.id, 't', chat, (c) => kartaYubor(c, karta, 'Sizni tadbirga taklif qilamiz'))) continue
      if (++uzildi >= 5) return void (toxtadi = true) // aloqa yo‘q: qolganlari keyingi daqiqada davom etadi
    }
    }
    await Promise.all(Array.from({ length: BIR_VAQTDA }, ishchi))
    if (toxtadi) return
    if (uzildi) return
    await d.execute(sql`UPDATE "meets" SET "invite_done" = true, "updated_at" = now() WHERE "id" = ${id}`)
  } catch (e) {
    logError('tadbir-taklif', e)
  } finally {
    ketmoqda.delete(id)
  }
}

/** Joy bo‘shadi: navbatdagilarga aytiladi */
export async function navbatXabari(t: Meet): Promise<void> {
  for (const c of await navbatdan(t)) {
    const p = await yozuvi(t.id, c)
    if (p) await xavfsizYubor(c, async (x) => yubor(x, `<b>Joy bo‘shadi, Siz ro‘yxatdasiz</b>\n\n<b>${xavfsiz(t.title)}</b>\n\n${vaqtJoy(t)}`, [[sahifa('Kirish kodim', tadbirYoli(t.id))]]))
  }
}

/** “Boraman”dan keyin nima bo‘lishi: kirish kodi va do‘stini chaqirish */
async function yozildi(chat: TgChat, t: Meet, p: MeetPerson): Promise<void> {
  if (p.status === 'navbat') return yubor(chat, `<b>Hozircha joylar to‘lgan, Siz navbatdasiz.</b>\n\nJoy bo‘shasa, shu yerga xabar beramiz.`)
  await yubor(chat, `<b>Kutib qolamiz!</b>\n\n<b>${xavfsiz(t.title)}</b>\n\n${vaqtJoy(t)}\n\nKiraverishda shaxsiy kirish kodingizni ko‘rsatasiz. Do‘stlaringizni ham chaqiring: kelgan har bir do‘stingiz obro‘ ballingizga qo‘shiladi.`, [
    [sahifa('Kirish kodim', tadbirYoli(t.id))],
    ...(t.friends ? [[await ulash(t, p)]] : []),
  ])
}
const YOPIQ = 'Bu tadbirga ro‘yxat yopilgan.'

export const isTadbirStart = (s: string) => DOST.test(s) || ZAL.test(s)
/** Botni ochgan havola: do‘st taklifi yoki zaldagi QR kod */
export async function tadbirStart(chat: TgChat, s: string): Promise<void> {
  const z = ZAL.exec(s)
  if (z) return zalda(chat, Number(z[1]), z[2])
  const egasi = await tokenEgasi(DOST.exec(s)![1])
  const t = egasi && (await tadbirOl(idsi(egasi.meet) ?? 0))
  if (!egasi || !t || t.status !== 'ochiq' || new Date(t.end).getTime() < Date.now()) return yubor(chat, YOPIQ)
  if (idsi(egasi.chat) === chat.id) return yubor(chat, 'Bu Sizning havolangiz. Uni do‘stingizga yuboring.', [[await ulash(t, egasi)]])
  // do‘st taklifi yopiq bo‘lsa ham, o‘ziga mo‘ljallangan tadbirga yozila oladi
  if (!t.friends && !(await mosmi(t, chat.id))) return yubor(chat, 'Bu tadbirga faqat taklif qilinganlar yoziladi.')
  await ochYozuv(t.id, chat.id, t.friends ? idsi(egasi.chat) : null)
  await kartaYubor(chat, t, egasi.name ? `${egasi.name} Sizni tadbirga chaqirmoqda` : 'Sizni tadbirga chaqirishmoqda')
}
async function zalda(chat: TgChat, id: number, kod: string): Promise<void> {
  const t = await tadbirOl(id)
  if (!t || t.status === 'qoralama' || t.status === 'bekor' || t.status === 'yakunlandi' || !davomatVaqti(t)) return yubor(chat, 'Hozir bu tadbirda davomat olinmayapti.')
  if (!zalKodiTogri(t.secret, id, kod)) return yubor(chat, 'Kod eskirgan. Ekrandagi QR kodni qayta skanerlang.')
  const p = await ochYozuv(id, chat.id)
  const kim = p.name ? null : await kimligi(chat.id)
  if (kim) await (await db()).update({ collection: 'meet-people', id: p.id, data: { name: kim.ism, place: kim.joy, phone: kim.tel }, overrideAccess: true })
  const r = await keldi(p, 'zal', 'O‘zi, zaldagi QR kod orqali')
  if (!r.yangi) return yubor(chat, 'Kelganingiz avval belgilangan.')
  await yubor(chat, `<b>Kelganingiz belgilandi</b>\n\n${xavfsiz(t.title)}`, p.name || kim ? [] : [[sahifa('Ma’lumotimni to‘ldirish', tadbirYoli(id))]])
}

/** Tadbir xabari ostidagi tugmalar. Qaytgan matn tugma bosilganda qisqa bildirishnoma bo‘lib chiqadi */
export async function tadbirTugma(chat: TgChat, data: string): Promise<string | undefined> {
  const x = /^e:([bxrn])(?::(\d{1,9}))?(?::([1-5]))?$/.exec(data)
  if (!x) return
  if (x[1] === 'n') {
    await chatYoz(chat.id, { tadbirYoq: true })
    return 'Tadbir takliflari endi kelmaydi. Kabinetda ko‘rinaveradi.'
  }
  const t = await tadbirOl(Number(x[2]))
  if (!t) return YOPIQ
  if (x[1] === 'r') {
    const p = await yozuvi(t.id, chat.id)
    if (!p?.cameAt || !x[3]) return
    await (await db()).update({ collection: 'meet-people', id: p.id, data: { rating: Number(x[3]) }, overrideAccess: true })
    return 'Bahoyingiz uchun rahmat!'
  }
  const oldingi = await yozuvi(t.id, chat.id)
  if (!oldingi && !(await mosmi(t, chat.id))) return 'Bu tadbirga faqat taklif qilinganlar yoziladi.'
  if (oldingi?.cameAt) return 'Kelganingiz avval belgilangan.'
  const j = await javobBer(t, chat.id, x[1] === 'b', await kimligi(chat.id))
  if (!j.ok) {
    if (j.sabab !== 'malumot') return YOPIQ
    await yubor(chat, 'Ro‘yxatga yozilish uchun ismingiz va o‘qish yoki ish joyingiz kerak.', [[sahifa('Ma’lumotimni to‘ldirish', tadbirYoli(t.id))]])
    return
  }
  if (j.holat === 'bormaydi') {
    if (oldingi?.status === 'boradi') await navbatXabari(t)
    return 'Javobingiz uchun rahmat. Fikringiz o‘zgarsa, “Boraman”ni bosing.'
  }
  if (oldingi?.status === j.holat) return j.holat === 'boradi' ? 'Siz ro‘yxatdasiz.' : 'Siz navbatdasiz.'
  await yozildi(chat, t, j.p)
}
/** Sahifada yozilgan odamga ham botda tasdiq boradi */
export async function yozildiXabari(chat: number, t: Meet, p: MeetPerson): Promise<void> {
  if (botYoqilgan()) await xavfsizYubor(chat, (c) => yozildi(c, t, p))
}
/**
 * Bekor qilindi yoki vaqti, joyi o‘zgardi: yozilganlarga aytiladi. Avval kimga aytish kerakligi bazada belgilanadi (`o` — xabar kutmoqda),
 * shuning uchun server o‘rtada qayta ishga tushsa ham qolganlariga yetib boradi. `vaqti` — boshlanish vaqti ko‘chgan: eslatmalar yangidan yuboriladi.
 */
export async function ozgarishBelgila(id: number, vaqti = false): Promise<void> {
  const d = await drizzle()
  if (vaqti) await d.execute(sql`UPDATE "meet_people" SET "sent" = translate("sent", 'kb', '') WHERE "meet_id" = ${id} AND "sent" IS NOT NULL`)
  await d.execute(sql`UPDATE "meet_people" SET "sent" = replace(COALESCE("sent", ''), 'o', '') || 'o', "updated_at" = now() WHERE "meet_id" = ${id} AND "status" IN ('boradi', 'navbat') AND "chat_id" IS NOT NULL`)
}
export async function ozgarishXabari(id: number): Promise<void> {
  if (!botYoqilgan()) return
  const r = await (await drizzle()).execute(sql`SELECT "id", "chat_id" FROM "meet_people" WHERE "meet_id" = ${id} AND "chat_id" IS NOT NULL AND position('o' in COALESCE("sent", '')) > 0 ORDER BY "id"`)
  for (const x of r.rows) {
    if (!(await belgiOl(Number(x.id), 'o'))) continue
    const t = await tadbirOl(id)
    if (!t) return
    const [bekor, sabab] = [t.status === 'bekor', t.sabab ?? '']
    const ketdi = await xavfsizYubor(Number(x.chat_id), (c) =>
      yubor(c, bekor ? `<b>Tadbir bekor qilindi</b>\n\n<b>${xavfsiz(t.title)}</b>${sabab ? `\n\nSababi: ${xavfsiz(sabab)}` : ''}` : `<b>Tadbir ma’lumoti o‘zgardi</b>\n\n<b>${xavfsiz(t.title)}</b>\n\n${vaqtJoy(t)}`, bekor ? [] : [[{ text: 'Borolmayman', callback_data: `e:x:${id}` }, sahifa('Batafsil', tadbirYoli(id))]]),
    )
    if (!ketdi) return void (await band(Number(x.id), 'o')) // aloqa yo‘q: keyingi daqiqada shu odamdan davom etadi
  }
}

/** Har daqiqada: to‘xtab qolgan taklif davom etadi, bir kun va uch soat oldin eslatiladi, tadbirdan keyin kelganlardan baho so‘raladi */
async function tick(): Promise<void> {
  const d = await drizzle()
  const soat = soatHozir()
  // bekor bo‘lgani yoki ko‘chgani kechasi ham aytiladi: odam bekorga yo‘lga chiqmasin
  for (const x of (await d.execute(sql`SELECT DISTINCT m."id" FROM "meets" m JOIN "meet_people" p ON p."meet_id" = m."id" WHERE m."end" > now() AND m."status" IN ('ochiq', 'yopiq', 'bekor') AND position('o' in COALESCE(p."sent", '')) > 0 AND p."updated_at" < now() - interval '1 minute'`)).rows) await ozgarishXabari(Number(x.id))
  // bo‘sh joy qolib, navbat turib qolgan bo‘lsa
  for (const x of (await d.execute(sql`SELECT m."id" FROM "meets" m JOIN "meet_people" p ON p."meet_id" = m."id" WHERE m."status" IN ('ochiq', 'yopiq') AND m."end" > now() GROUP BY m."id" HAVING count(*) FILTER (WHERE p."status" = 'navbat') > 0 AND (m."limit" IS NULL OR count(*) FILTER (WHERE p."status" = 'boradi') < m."limit")`)).rows) {
    const t = await tadbirOl(Number(x.id))
    if (t) await navbatXabari(t)
  }
  if (taklifVaqti()) for (const x of (await d.execute(sql`SELECT "id" FROM "meets" WHERE "status" = 'ochiq' AND "invite_at" IS NOT NULL AND COALESCE("invite_done", false) = false AND "start" > now()`)).rows) void taklifTarqat(Number(x.id))
  if (soat < 7 || soat >= 21) return // kechasi xabar yuborilmaydi; ertalabki tadbirning shu kungi eslatmasi 7:00 dan boradi
  const kimlar = async (belgi: string, shart: ReturnType<typeof sql>) =>
    (await d.execute(sql`SELECT p."id", p."chat_id" c, p."meet_id" m FROM "meet_people" p JOIN "meets" m ON m."id" = p."meet_id" WHERE p."chat_id" IS NOT NULL AND position(${belgi} in COALESCE(p."sent", '')) = 0 AND m."status" IN ('ochiq', 'yopiq', 'yakunlandi') AND ${shart} ORDER BY p."id" LIMIT 300`)).rows.map((x) => ({ id: Number(x.id), chat: Number(x.c), meet: Number(x.m) }))
  // bugun yoki ertaga yozilgan odamga ortiqcha eslatma bormaydi
  if (soat >= 9) for (const x of await kimlar('k', sql`p."status" = 'boradi' AND p."came_at" IS NULL AND m."start" BETWEEN now() + interval '5 hours' AND now() + interval '26 hours' AND p."answered_at" < now() - interval '6 hours'`)) {
    const t = await tadbirOl(x.meet)
    if (t && !(await birMarta(x.id, 'k', x.chat, (c) => yubor(c, `<b>Eslatma: tadbirga oz qoldi</b>\n\n<b>${xavfsiz(t.title)}</b>\n\n${vaqtJoy(t)}\n\nBora olmasangiz, bildiring: joyingiz navbatdagi yoshga beriladi.`, [[sahifa('Kirish kodim', tadbirYoli(t.id)), { text: 'Borolmayman', callback_data: `e:x:${t.id}` }]])))) return
  }
  for (const x of await kimlar('b', sql`p."status" = 'boradi' AND p."came_at" IS NULL AND m."start" BETWEEN now() + interval '30 minutes' AND now() + interval '3 hours'`)) {
    const t = await tadbirOl(x.meet)
    if (t && !(await birMarta(x.id, 'b', x.chat, (c) => yubor(c, `<b>Bugun ko‘rishamiz</b>\n\n<b>${xavfsiz(t.title)}</b>\n\n${vaqtJoy(t)}`, [[sahifa('Kirish kodim', tadbirYoli(t.id))], ...(t.map ? [[{ text: 'Xaritada ochish', url: t.map }]] : [])])))) return
  }
  if (soat >= 9) for (const x of await kimlar('r', sql`p."came_at" IS NOT NULL AND m."end" BETWEEN now() - interval '2 days' AND now() - interval '30 minutes'`)) {
    const t = await tadbirOl(x.meet)
    if (t && !(await birMarta(x.id, 'r', x.chat, (c) => yubor(c, `<b>Qatnashganingiz uchun rahmat!</b>\n\n${xavfsiz(t.title)}\n\nTadbirni qanday baholaysiz?`, [[1, 2, 3, 4, 5].map((n) => ({ text: String(n), callback_data: `e:r:${t.id}:${n}` })), [sahifa('Faoliyatim', '/kabinet/faoliyatim')]])))) return
  }
}
export function tadbirTaymeri(): void {
  if (g.__tadbirTaymer) return
  g.__tadbirTaymer = true
  let bandmi = false
  setInterval(() => {
    if (bandmi) return
    bandmi = true
    void tick().catch((e) => logError('tadbir-taymer', e)).finally(() => (bandmi = false))
  }, 60_000)
}
