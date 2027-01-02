import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { APPEAL_TYPES } from '@/collections/Appeals'
import { darajaNomi } from '@/lib/guvohnoma/daraja'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { ozSozi } from '@/lib/tgchat/alifbo'
import { botYoqilgan, tg, TgXato } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { xodimdami } from '@/lib/tgchat/savol'
import { turi } from '@/lib/tgchat/oz-javob-turi'
import { kalitYop } from '@/lib/tgchat/yop'
import { BUYRUQ, db, drizzle, matnYubor } from '@/lib/tgchat/yozish'
import type { LeaderMessage, LeaderThread, Officer, TgChat } from '@/payload-types'

import { azoTop, type Odam, odamByChat, yetakchiChati } from './azolar'
import { blokXatosi } from '@/lib/tgchat/blok'

/**
 * Yetakchi va a’zo o‘rtasidagi yozishma. Ikkalasi ham telefon raqamini ko‘rmaydi: xabarni bot yetkazadi.
 * Suhbat Kengashning o‘z yozishmalaridan (tg-messages) alohida turadi.
 */
export type Mavzu = NonNullable<LeaderThread['topic']>
export type Fayl = { id: string; nom?: string; tur: NonNullable<LeaderMessage['fileKind']> }
export type Mazmun = { text: string; fayl?: Fayl; yangiFayl?: { data: Buffer; nom: string; mime: string; rasm: boolean } }
export const MATN_MAX = 3000
/** Telegramning o‘z chegarasi: botda yozilgan uzun xabar kabinetda ham to‘liq turadi */
const TG_MAX = 4096
const IZOH_MAX = 700
export const mavzuNomi = (t: unknown) => APPEAL_TYPES.find((x) => x.value === t)?.label ?? 'Murojaat'

export const xavfsiz = (s: string) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!)
export const idOl = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))
export const kabinetManzili = (t: Pick<LeaderThread, 'id' | 'kind'>) => `${SITE}/uz/yetakchi/${t.kind === 'murojaat' ? 'murojaatlar' : 'xabarlar'}/${t.id}`

/** Suhbat shu yetakchiga ko‘rinadimi: murojaat — OTT bo‘yicha, yozishma — faqat o‘ziniki */
const meniki = (t: LeaderThread, y: Officer) => t.place === y.place && (t.kind === 'murojaat' || idOl(t.leaderChat) === yetakchiChati(y))

export async function suhbatTop(y: Officer, id: number): Promise<LeaderThread | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null
  const t = await (await db()).findByID({ collection: 'leader-threads', id, depth: 1, overrideAccess: true, disableErrors: true })
  return t && meniki(t, y) ? t : null
}

type Yozuv = { dir: LeaderMessage['dir']; m: Mazmun; key?: string }
/** Xabarni bazaga yozadi. Shu Telegram xabari allaqachon yozilgan bo‘lsa — null */
async function yoz(t: LeaderThread, { dir, m, key }: Yozuv): Promise<LeaderMessage | null> {
  const payload = await db()
  if (key && (await payload.count({ collection: 'leader-messages', where: { key: { equals: key } }, overrideAccess: true })).totalDocs) return null
  const text = kalitYop(m.text).slice(0, TG_MAX)
  const x = await payload.create({ collection: 'leader-messages', data: { thread: t.id, dir, text, fileId: m.fayl?.id, fileName: m.fayl?.nom?.slice(0, 200) ?? m.yangiFayl?.nom, fileKind: m.fayl?.tur ?? (m.yangiFayl ? (m.yangiFayl.rasm ? 'rasm' : 'fayl') : undefined), key }, overrideAccess: true })
  if (dir === 'tizim') return x
  const qisqa = (text || x.fileName || 'Fayl').replace(/\s+/g, ' ').slice(0, 160)
  // bitta amal: bir paytda kelgan xabarlarda hisob yo‘qolmaydi. Yetakchi javob bersa, murojaat “ko‘rib chiqilmoqda”ga o‘tadi
  await (await drizzle()).execute(
    dir === 'azo'
      ? sql`UPDATE "leader_threads" SET "unread" = COALESCE("unread", 0) + 1, "last_text" = ${qisqa}, "last_dir" = ${dir}, "last_at" = now(), "updated_at" = now(), "status" = CASE WHEN "status" = 'yopildi' THEN 'jarayonda'::"enum_leader_threads_status" ELSE "status" END WHERE "id" = ${t.id}`
      : sql`UPDATE "leader_threads" SET "unread" = 0, "last_text" = ${qisqa}, "last_dir" = ${dir}, "last_at" = now(), "updated_at" = now(), "status" = CASE WHEN "status" = 'yangi' THEN 'jarayonda'::"enum_leader_threads_status" ELSE "status" END WHERE "id" = ${t.id}`,
  )
  return x
}

export type Tugma = { text: string; callback_data?: string; url?: string; web_app?: { url: string } }
/** Kabinetning kerakli joyi Telegram ichida ochiladi (Mini App faqat https’da ishlaydi; lokalda oddiy havola) */
export const kabinetTugmasi = (text: string, url = `${SITE}/uz/yetakchi`): Tugma => (url.startsWith('https://') ? { text, web_app: { url } } : { text, url })
type Yuborilgan = { message_id: number; document?: { file_id: string }; photo?: { file_id: string }[] }
const AMAL = { rasm: ['sendPhoto', 'photo'], fayl: ['sendDocument', 'document'], ovoz: ['sendVoice', 'voice'], video: ['sendVideo', 'video'] } as const

/** Matn `max` belgidan (birinchi bo‘lagi `bosh` dan) oshmaydigan qismlarga imkon qadar so‘z orasidan bo‘linadi; emoji yarmidan uzilmaydi */
export function matnBolak(s: string, bosh: number, max = bosh): string[] {
  const l: string[] = []
  let q = s
  for (let n = bosh; q.length > n; n = max) {
    const orasi = Math.max(q.lastIndexOf(' ', n), q.lastIndexOf('\n', n))
    const i = orasi > n * 0.8 ? orasi : /[\uD800-\uDBFF]/.test(q[n - 1]) ? n - 1 : n
    l.push(q.slice(0, i))
    q = q.slice(i).trimStart()
  }
  return q || !l.length ? [...l, q] : l
}
const javobTarzida = (message_id: number) => ({ reply_parameters: { message_id, allow_sending_without_reply: true } })

/** Telegramdagi faylni raqami bilan yuboradi. Musiqa “ovoz”, dumaloq video “video” bo‘lib saqlangan: Telegram ularni faqat o‘z turida qabul qiladi */
async function raqamliFayl(chat_id: string, f: Fayl, caption: string, reply_markup: unknown): Promise<Yuborilgan> {
  const [amal, maydon] = AMAL[f.tur]
  const umumiy = { chat_id, caption, parse_mode: 'HTML', reply_markup }
  try {
    return await tg<Yuborilgan>(amal, { ...umumiy, [maydon]: f.id })
  } catch (e) {
    if (!(e instanceof TgXato) || e.kod !== 400 || (f.tur !== 'ovoz' && f.tur !== 'video')) throw e
    if (f.tur === 'ovoz') return tg<Yuborilgan>('sendAudio', { ...umumiy, audio: f.id })
    // dumaloq videoga izoh yozib bo‘lmaydi: kimdan ekani va tugmasi alohida xabarda boradi
    const v = await tg<Yuborilgan>('sendVideoNote', { chat_id, video_note: f.id })
    return tg<Yuborilgan>('sendMessage', { chat_id, text: caption, parse_mode: 'HTML', reply_markup, ...javobTarzida(v.message_id) })
  }
}

/** Botdan matn yoki fayl yuboradi. Fayl bo‘lsa, matn uning izohi bo‘ladi */
export async function botdan(chat: TgChat, bosh: string, oxir: string, m: Mazmun, tugmalar: Tugma[]): Promise<{ copy: string; fileId?: string }> {
  // bitta xabarga sig‘magan matn qirqilmaydi, davomi keyingi xabarda boradi. Tugma va javob yo‘riqnomasi oxirgisida turadi
  const ilova = !!(m.fayl || m.yangiFayl)
  const [birinchi, ...davomi] = ilova && m.text.length > IZOH_MAX ? ['', ...matnBolak(m.text, 3500)] : matnBolak(m.text, MATN_MAX, 3500)
  const html = (t: string, b: string, o: string) => [b, t && ozSozi(xavfsiz(t)), o].filter(Boolean).join('\n\n')
  const matn = html(birinchi, bosh, davomi.length ? '' : oxir)
  const tugma = tugmalar.length ? { inline_keyboard: tugmalar.map((t) => [t]) } : undefined
  const reply_markup = davomi.length ? undefined : tugma
  let r: Yuborilgan
  if (m.yangiFayl) {
    const fd = new FormData()
    fd.set('chat_id', chat.chatId)
    fd.set('caption', matn)
    fd.set('parse_mode', 'HTML')
    if (reply_markup) fd.set('reply_markup', JSON.stringify(reply_markup))
    fd.set(m.yangiFayl.rasm ? 'photo' : 'document', new Blob([new Uint8Array(m.yangiFayl.data)], { type: m.yangiFayl.mime }), m.yangiFayl.nom)
    r = await tg<Yuborilgan>(m.yangiFayl.rasm ? 'sendPhoto' : 'sendDocument', fd, 60_000)
  } else if (m.fayl) {
    r = await raqamliFayl(chat.chatId, m.fayl, matn, reply_markup)
  } else r = await tg<Yuborilgan>('sendMessage', { chat_id: chat.chatId, text: matn, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup })
  let oxirgi = r.message_id
  for (const [i, t] of davomi.entries()) {
    const yakun = i === davomi.length - 1
    oxirgi = (await tg<Yuborilgan>('sendMessage', { chat_id: chat.chatId, text: html(t, '', yakun ? oxir : ''), parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...javobTarzida(oxirgi), ...(yakun ? { reply_markup: tugma } : {}) })).message_id
  }
  return { copy: `${chat.chatId}:${oxirgi}`, fileId: r.photo?.at(-1)?.file_id ?? r.document?.file_id }
}
export const botBloklandi = (chat: number, e: unknown) => blokXatosi(chat, e).catch(() => null)

/** Bot orqali yetkazadi va narigi tomondagi nusxaning raqamini yozib qo‘yadi: unga yozilgan javob shu suhbatga tushadi */
async function yetkaz(chat: TgChat, x: LeaderMessage, bosh: string, oxir: string, m: Mazmun, tugmalar: Tugma[]): Promise<boolean> {
  const payload = await db()
  const belgila = (data: Partial<LeaderMessage>) => payload.update({ collection: 'leader-messages', id: x.id, data, overrideAccess: true })
  if (!botYoqilgan() || chat.blocked) return (await belgila({ failed: true }), false)
  try {
    const r = await botdan(chat, bosh, oxir, m, tugmalar)
    await belgila({ copy: r.copy, ...(m.yangiFayl ? { fileId: r.fileId } : {}) })
    return true
  } catch (e) {
    logError('yetakchi-xabar', e)
    await belgila({ failed: true })
    await botBloklandi(chat.id, e)
    return false
  }
}

export const chatOl = async (x: number | TgChat): Promise<TgChat | null> => (typeof x === 'object' ? x : (await db()).findByID({ collection: 'tg-chats', id: x, depth: 0, overrideAccess: true, disableErrors: true }))

/** Yetakchi va a’zoning (yoki koordinatorning) yagona yozishmasi: bo‘lmasa, ochiladi. Bir vaqtda ikki marta ochilmaydi (key yagona) */
export async function yozishmaOch(y: Officer, a: Pick<Odam, 'id' | 'name' | 'tgChat'>): Promise<LeaderThread | null> {
  const [yc, ac] = [yetakchiChati(y), idOl(a.tgChat)]
  if (!yc || !ac || yc === ac) return null
  const payload = await db()
  const key = `${yc}:${ac}`
  const top = async () => (await payload.find({ collection: 'leader-threads', where: { key: { equals: key } }, limit: 1, depth: 1, pagination: false, overrideAccess: true })).docs[0] ?? null
  const bor = await top()
  if (bor) {
    if (bor.place === y.place && bor.name === a.name && idOl(bor.member) === a.id) return bor
    return payload.update({ collection: 'leader-threads', id: bor.id, data: { place: y.place, name: a.name, member: a.id }, depth: 1, overrideAccess: true })
  }
  try {
    return await payload.create({ collection: 'leader-threads', data: { kind: 'xabar', place: y.place, leaderChat: yc, member: a.id, chat: ac, name: a.name, status: 'jarayonda', key }, depth: 1, overrideAccess: true })
  } catch (e) {
    const t = await top()
    if (t) return t
    throw e
  }
}

/**
 * Suhbatdagi xabarni hozir kim oladi: faqat OTTning amaldagi yetakchisi. Guvohnomasi bekor qilingan yoki almashgan yetakchiga
 * hech narsa bormaydi: yozishma yopiladi, murojaat esa yangi yetakchiga o‘tadi.
 */
export async function oluvchi(t: LeaderThread): Promise<number | null> {
  const y = await amaldagiYetakchi(t.place)
  const yc = y && yetakchiChati(y)
  return yc && (t.kind === 'murojaat' || yc === idOl(t.leaderChat)) ? yc : null
}

/** A’zo yozdi: kabinetga tushadi va yetakchining Telegramiga boradi */
export async function azoYozdi(t: LeaderThread, a: Odam, m: Mazmun, key: string): Promise<boolean> {
  const kimga = await oluvchi(t)
  if (!kimga) return false
  // yetakchi ma’lumotni tahrirlagandan keyingi birinchi javob: nima haqida ekani ko‘rinib turadi
  const oldingi = t.kind === 'xabar' ? (await xabarlar(t.id)).at(-1) : null
  const x = await yoz(t, { dir: 'azo', m, key })
  if (!x) return false
  const chat = await chatOl(kimga)
  if (!chat) return true
  const bosh = t.kind === 'murojaat' ? `<b>Murojaat: ${mavzuNomi(t.topic).toLowerCase()}</b>\n${xavfsiz(a.name)}` : `<b>Yangi xabar</b>\n${xavfsiz(a.name)}, ${a.id ? `bosqichi: ${darajaNomi(a.level)}` : 'koordinator'}${oldingi?.dir === 'tizim' && oldingi.text ? `\n<i>${xavfsiz(oldingi.text.slice(0, 600))}</i>` : ''}`
  await yetkaz(chat, x, bosh, '<i>Javob berish uchun shu xabarga javob (Reply) yozing.</i>', m, [kabinetTugmasi('Kabinetda ochish', kabinetManzili(t))])
  return true
}

/** Yetakchi yozdi (kabinetda yoki botda): a’zoga bot yetkazadi */
export async function yetakchiYozdi(y: Officer, t: LeaderThread, m: Mazmun, key?: string): Promise<{ ok: boolean; takror?: boolean; yopiq?: boolean }> {
  // a’zo hali shu OTTda, guvohnomasi amalda va o‘sha Telegram hisobida bo‘lsagina yoziladi
  const a = (await azoTop(y.place, idOl(t.member) ?? 0)) ?? (t.kind === 'xabar' ? await odamByChat(idOl(t.chat)!, y.place, true) : null)
  const chat = a && idOl(a.tgChat) === idOl(t.chat) ? await chatOl(t.chat) : null
  if (!chat) return { ok: false, yopiq: true }
  const x = await yoz(t, { dir: 'yetakchi', m, key })
  if (!x) return { ok: true, takror: true }
  const kim = `<b>${xavfsiz(y.name)}, yoshlar yetakchisi</b>${t.kind === 'murojaat' ? '\nMurojaatingizga javob' : ''}`
  return { ok: await yetkaz(chat, x, kim, '', m, [{ text: 'Javob yozish', callback_data: `y:t:${t.id}` }]) }
}

/**
 * Yetakchi odamning ma’lumotini tahrirladi: xabardagi “xato bo‘lsa” degan javob Kengashga emas, shu yetakchining o‘ziga boradi.
 * Yozishma ochib bo‘lmasa (yetakchining Telegrami yo‘q yoki odam uning o‘zi) — null, javob odatdagidek Kengashga keladi.
 */
export type JavobYoli = { t: LeaderThread; chat: number; /** xabar oxiriga qo‘yiladigan gap */ gap: string }
export async function javobYoli(y: Officer, chat: number): Promise<JavobYoli | null> {
  try {
    const a = await odamByChat(chat, y.place, true)
    const t = a && (await yozishmaOch(y, a))
    if (!t || !(await oluvchi(t))) return null
    const c = await chatOl(chat)
    // Kengash xodimi bilan yozishayotgan odamning keyingi xabari o‘sha suhbatning davomi bo‘lishi mumkin: yetakchiga faqat Reply bilan yoziladi
    return { t, chat, gap: !c || (await xodimdami(c)) ? 'Xato bo‘lsa, shu xabarga javob (Reply) yozing: uni yetakchingiz o‘qiydi.' : 'Xato bo‘lsa, javobingizni yozing: uni yetakchingiz o‘qiydi.' }
  } catch (e) {
    logError('yetakchi-tahrir-javobi', e)
    return null
  }
}
/** Tahrir xabari yuborilgach chaqiriladi. `tarix` — suhbatda qoladigan yozuv, `matn` — yuborilgan xabarning boshi: unga yozilgan Reply ham yetakchiga boradi */
export async function javobKut(yol: JavobYoli | null, tarix: string, matn: string): Promise<void> {
  if (!yol) return
  try {
    const d = await drizzle()
    const r = await d.execute(sql`SELECT "key" FROM "tg_messages" WHERE "chat_id" = ${yol.chat} AND "dir" = 'out' AND starts_with("text", ${matn.slice(0, 300)}) AND "created_at" > now() - interval '10 minutes' ORDER BY "id" DESC LIMIT 1`)
    const nusxa = r.rows[0]?.key as string | undefined
    // xabar yetib bormagan: javob ham kutilmaydi
    if (!nusxa) return
    const x = await yoz(yol.t, { dir: 'tizim', m: { text: tarix } })
    if (x) await (await db()).update({ collection: 'leader-messages', id: x.id, data: { copy: nusxa }, overrideAccess: true })
    const c = await chatOl(yol.chat)
    // xabar ketayotganda xodim yozgan yoki odam boshqa suhbat ochgan bo‘lishi mumkin: ular buzilmaydi
    if (!c || (await xodimdami(c))) return
    await d.execute(sql`UPDATE "tg_chats" SET "yt_rejim" = ${`x:${yol.t.id}`}, "yt_rejim_at" = now() WHERE "id" = ${yol.chat} AND "kut_at" IS NULL
      AND ("yt_rejim" IS NULL OR "yt_rejim" LIKE 'x:%' OR "yt_rejim_at" < now() - interval '30 minutes')`)
  } catch (e) {
    logError('yetakchi-tahrir-javobi', e)
  }
}

/** Yangi murojaat: a’zo botda turini tanlab yozadi */
export async function murojaatOch(y: Officer, a: Odam, topic: Mavzu, m: Mazmun, key: string): Promise<LeaderThread | null> {
  const [yc, ac] = [yetakchiChati(y), idOl(a.tgChat)]
  if (!yc || !ac) return null
  const payload = await db()
  if ((await payload.count({ collection: 'leader-messages', where: { key: { equals: key } }, overrideAccess: true })).totalDocs) return null
  const t = await payload.create({ collection: 'leader-threads', data: { kind: 'murojaat', place: y.place, leaderChat: yc, member: a.id, chat: ac, name: a.name, topic, status: 'yangi' }, depth: 1, overrideAccess: true })
  await azoYozdi(t, a, m, key)
  return t
}

export type SuhbatQator = { id: number; ism: string; azo: number | null; surat: boolean; oxirgi: string; men: boolean; vaqt: string; yangi: number; holat: LeaderThread['status']; mavzu: string }
export async function suhbatlar(y: Officer, kind: LeaderThread['kind'], holat?: LeaderThread['status'], limit = 100): Promise<SuhbatQator[]> {
  const yc = yetakchiChati(y)
  if (kind === 'xabar' && !yc) return []
  const r = await (await db()).find({
    collection: 'leader-threads',
    where: { and: [{ kind: { equals: kind } }, { place: { equals: y.place } }, ...(kind === 'xabar' ? [{ leaderChat: { equals: yc } }, { lastAt: { exists: true } }] : []), ...(holat ? [{ status: { equals: holat } }] : [])] },
    sort: '-lastAt',
    limit,
    depth: 1,
    pagination: false,
    overrideAccess: true,
  })
  return r.docs.map((t) => {
    const a = t.member && typeof t.member === 'object' ? t.member : null
    return { id: t.id, ism: t.name, azo: a?.id ?? null, surat: !!a?.photo, oxirgi: t.lastText ?? '', men: t.lastDir === 'yetakchi', vaqt: t.lastAt ?? t.createdAt, yangi: t.unread ?? 0, holat: t.status, mavzu: mavzuNomi(t.topic) }
  })
}

export async function xabarlar(thread: number, limit = 200): Promise<LeaderMessage[]> {
  return (await (await db()).find({ collection: 'leader-messages', where: { thread: { equals: thread } }, sort: '-createdAt', limit, depth: 0, pagination: false, overrideAccess: true })).docs.reverse()
}
export const oqildi = async (id: number) => void (await (await drizzle()).execute(sql`UPDATE "leader_threads" SET "unread" = 0 WHERE "id" = ${id} AND COALESCE("unread", 0) > 0`))

/** Menyudagi sonlar */
export async function sonlar(y: Officer): Promise<{ xabar: number; murojaat: number; koordinator: number; bosqich: number; material: number; tuzilma: number }> {
  const r = await (await drizzle()).execute(sql`SELECT
    (SELECT count(*) FROM "leader_threads" WHERE "kind" = 'xabar' AND "leader_chat_id" = ${yetakchiChati(y) ?? 0} AND "place" = ${y.place} AND COALESCE("unread", 0) > 0) xabar,
    (SELECT count(*) FROM "leader_threads" WHERE "kind" = 'murojaat' AND "place" = ${y.place} AND ("status" = 'yangi' OR (COALESCE("unread", 0) > 0 AND "status" <> 'yopildi')))
      + (SELECT count(*) FROM "appeals" WHERE "ijro_place" = ${y.place} AND ("ijro" = 'yetakchida' OR COALESCE("ijro_yangi", 0) > 0)) murojaat,
    (SELECT count(*) FROM "officers" WHERE "place" = ${y.place} AND "status" = 'tavsiya' AND "post" IN ('fakultet', 'yonalish', 'fakyonalish')) + (SELECT count(*) FROM "leader_requests" WHERE "place" = ${y.place} AND "egasi" AND "status" = 'yetakchida') koordinator,
    (SELECT count(*) FROM "level_requests" WHERE "place" = ${y.place} AND "status" = 'tavsiya') bosqich,
    (SELECT count(*) FROM "org_materials" WHERE "place" = ${y.place} AND ("status" = 'qaytarildi' OR ("status" = 'qoralama' AND "ready"))) material,
    (SELECT count(*) FROM "student_orgs" WHERE "place" = ${y.place} AND "status" = 'yetakchida') + (SELECT count(*) FROM "student_org_news" n JOIN "student_orgs" o ON o."id" = n."org_id" WHERE n."status" = 'kutmoqda' AND o."status" = 'qabul' AND o."scope" = 'ott' AND o."place" = ${y.place}) tuzilma`)
  const x = r.rows[0] ?? {}
  return { xabar: Number(x.xabar ?? 0), murojaat: Number(x.murojaat ?? 0), koordinator: Number(x.koordinator ?? 0), bosqich: Number(x.bosqich ?? 0), material: Number(x.material ?? 0), tuzilma: Number(x.tuzilma ?? 0) }
}

/** Murojaatni hal qilindi deb belgilash yoki qayta ochish; a’zoga xabar boradi */
export async function holatQoy(y: Officer, t: LeaderThread, status: 'yopildi' | 'jarayonda', natija = ''): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "leader_threads" SET "status" = ${status}::"enum_leader_threads_status", "result" = ${status === 'yopildi' ? natija : null}, "unread" = 0, "updated_at" = now() WHERE "id" = ${t.id} AND "kind" = 'murojaat' AND "status" <> ${status}::"enum_leader_threads_status" AND "status" <> 'kengashda' RETURNING "id"`)
  if (!r.rows.length) return false
  await yoz(t, { dir: 'tizim', m: { text: status === 'yopildi' ? `Murojaat yopildi. Natija: ${natija}` : 'Murojaat qayta ochildi.' } })
  if (status === 'yopildi') await xabarBer(idOl(t.chat)!, `${mavzuNomi(t.topic)} bo‘yicha murojaatingiz ko‘rib chiqildi.\n\nNatija: ${natija}\n\nYoshlar yetakchisi: ${y.name}.\n\nSavolingiz qolgan bo‘lsa, uning javobi ostidagi “Javob yozish” tugmasini bosing.`)
  return true
}

/** Kengashga uzatish: a’zoning o‘zi yozganlari paneldagi “Murojaatlar”ga tushadi, a’zoga aytiladi */
export async function kengashga(y: Officer, t: LeaderThread, izoh: string): Promise<{ ok: boolean; message: string }> {
  const payload = await db()
  const a = t.member && typeof t.member === 'object' ? t.member : null
  if (!a) return { ok: false, message: 'A’zoning yozuvi topilmadi.' }
  // bitta amal bilan band qilinadi: tugma ikki marta bosilsa ham bitta murojaat ochiladi
  const band = await (await drizzle()).execute(sql`UPDATE "leader_threads" SET "status" = 'kengashda', "unread" = 0, "updated_at" = now() WHERE "id" = ${t.id} AND "status" <> 'kengashda' RETURNING "id"`)
  if (!band.rows.length) return { ok: false, message: 'Bu murojaat Kengashga allaqachon uzatilgan.' }
  let ochildi = false
  try {
    const yozgan = (await xabarlar(t.id)).filter((x) => x.dir === 'azo' && x.text).slice(-15).map((x) => x.text)
    const d = await payload.create({
      collection: 'appeals',
      data: { type: (t.topic ?? 'ariza') as never, status: 'yangi', name: a.name, phone: a.phone, email: a.email || undefined, tgChat: idOl(t.chat), message: yozgan.join('\n\n').slice(0, 5000) || 'Matn yozilmagan', note: `Yoshlar yetakchisi ${y.name} (${y.place}) uzatdi.${izoh ? `\nIzohi: ${izoh}` : ''}` },
      overrideAccess: true,
    })
    ochildi = true
    await payload.update({ collection: 'leader-threads', id: t.id, data: { appeal: d.id }, overrideAccess: true })
    await yoz(t, { dir: 'tizim', m: { text: `Kengashga uzatildi.${izoh ? ` Izoh: ${izoh}` : ''}` } })
    await xabarBer(idOl(t.chat)!, `Murojaatingiz Toshkent shahar hududiy Kengashiga uzatildi. Javob shu yerda beriladi.\n\nUzatgan: ${y.name}, yoshlar yetakchisi.`)
    return { ok: true, message: 'Murojaat Kengashga uzatildi.' }
  } catch (e) {
    logError('yetakchi-uzatish', e)
    // murojaat ochilgan bo‘lsa, holat qaytarilmaydi: aks holda ikkinchi bosishda takror murojaat ochilardi
    if (ochildi) return { ok: true, message: 'Murojaat Kengashga uzatildi.' }
    await payload.update({ collection: 'leader-threads', id: t.id, data: { status: t.status }, overrideAccess: true }).catch(() => null)
    return { ok: false, message: 'Uzatib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

const maxfiyXabar = (s: string) => /^(Kontakt|Joylashuv): /.test(s) || ['kod', 'raqam'].includes(turi(s) ?? '')
// tartib muhim: avval sana va guvohnoma raqami tanib olinadi (ular qoladi), keyin telefon, keyin 6 xonali kod
const AJR = String.raw`[\s().,/\-\u2010-\u2015]{0,3}`
const QOLADI = String.raw`\d{1,2}\.\d{1,2}\.(?:19|20)\d{2}(?!\d)|20\d{2}-\d{4,5}(?!\d)`
const RAQAMLAR = new RegExp(String.raw`(?<!\d)(?:(${QOLADI})|(\+?\d(?:(?!${AJR}(?<!\d)(?:${QOLADI}))${AJR}\d){8,})|(\d{3}[\s.\-\u2010-\u2015]?\d{3}))(?!\d)`, 'g')
/** Matn ichidagi telefon raqami (qanday ajratib yozilgan bo‘lmasin) va 6 xonali kod yopiladi; guvohnoma raqami, sana va fakultet raqami qoladi */
export const raqamsiz = (s: string) => s.replace(RAQAMLAR, (x, qoladi, tel) => (qoladi ? x : tel ? '[telefon raqami]' : '[kod]'))

/**
 * Kengashga yozilgan xabar odamning o‘z yoshlar yetakchisiga o‘tadi: javobsiz turgan xabarlari yozishmaga tushadi, yetakchi shu yerning o‘zida
 * javob beradi. Odamga aytiladi va keyingi yozganlari ham yetakchisiga boradi (“Suhbatni yakunlash” tugmasigacha).
 */
export async function xodimdanYetakchiga(chatId: number): Promise<{ ok: boolean; message: string }> {
  const payload = await db()
  const c = await chatOl(chatId)
  if (!c?.kutAt) return { ok: false, message: 'Bu suhbatda javob kutayotgan xabar yo‘q.' }
  if (c.mavzu === 'shikoyat') return { ok: false, message: 'Shikoyat yetakchiga yuborilmaydi: u yetakchining o‘zi haqida bo‘lishi mumkin. Kengash javob beradi yoki avval mavzusini o‘zgartiring.' }
  const a = await odamByChat(chatId, undefined, true)
  if (!a) return { ok: false, message: 'Bu odam a’zo yoki koordinator emas, yetakchisi aniqlanmadi.' }
  const y = await amaldagiYetakchi(a.place)
  const t = y && (await yozishmaOch(y, a))
  if (!y || !t || !(await oluvchi(t))) return { ok: false, message: `${a.place} yoshlar yetakchisi hali kabinetga ulanmagan yoki bu odam yetakchining o‘zi.` }
  const hammasi = (await payload.find({ collection: 'tg-messages', where: { and: [{ chat: { equals: chatId } }, { dir: { equals: 'in' } }, { createdAt: { greater_than_equal: new Date(Date.parse(c.kutAt) - 5_000).toISOString() } }] }, sort: 'id', limit: 10, depth: 0, pagination: false, overrideAccess: true }))
    .docs.filter((m) => !BUYRUQ.test(m.text ?? '') && (m.text || m.fileId))
  // yetakchiga telefon raqami, joylashuv va tasdiqlash kodi ko‘rsatilmaydi (to‘g‘ridan to‘g‘ri yozishmadagi kabi)
  const l = hammasi.filter((m) => m.fileId || !maxfiyXabar(m.text ?? ''))
  if (!l.length) return { ok: false, message: hammasi.length ? 'Xabarda faqat telefon raqami, kod yoki joylashuv bor, u yetakchiga yuborilmaydi.' : 'Odam hali savolini yozmagan, yetakchiga yuboradigan xabar yo‘q.' }
  let n = 0
  for (const m of l) if (await azoYozdi(t, a, { text: raqamsiz(m.text ?? ''), ...(m.fileId ? { fayl: { id: m.fileId, nom: m.fileName ? raqamsiz(m.fileName) : undefined, tur: m.fileKind ?? 'fayl' } } : {}) }, m.key ?? `kengash:${m.id}`)) n++
  if (!n) return { ok: false, message: 'Bu xabarlar yetakchiga allaqachon yuborilgan.' }
  // odam bundan xabar topmagan bo‘lsa, keyingi yozganlari yetakchiga burilmaydi: ular Kengashga kelaveradi
  const aytildi = await matnYubor(c, `Xabaringiz yoshlar yetakchingizga yuborildi: ${y.name}. Javobi shu suhbatga keladi. Davom ettirib yozsangiz, u ham yetakchingizga boradi.`, undefined, [{ text: 'Suhbatni yakunlash', callback_data: 'y:tugat' }]).then(() => true, (e) => (logError('suhbat-yetakchiga', e), false))
  await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "kut_at" = NULL, "unread" = 0, "yt_rejim" = ${aytildi ? `t:${t.id}` : null}, "yt_rejim_at" = ${aytildi ? new Date().toISOString() : null}::timestamptz WHERE "id" = ${chatId}`)
  const qoldi = hammasi.length - l.length
  return { ok: true, message: `Yoshlar yetakchisiga yuborildi: ${y.name}.${qoldi ? ` Raqam yoki kod yozilgan ${qoldi} ta xabar yuborilmadi.` : ''}${aytildi ? '' : ' Odamning o‘ziga xabar bormadi.'}` }
}
