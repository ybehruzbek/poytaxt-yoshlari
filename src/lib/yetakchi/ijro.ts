import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { amaldagi, amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { kalitYop } from '@/lib/tgchat/yop'
import { umumiyTozala } from '@/lib/umumiy'
import { db, drizzle, matnYubor } from '@/lib/tgchat/yozish'
import type { Appeal, AppealStep, Officer, TgChat } from '@/payload-types'

import { yetakchiChati } from './azolar'
import { IJRO_MATN, NATIJA, type Natija, type Qadam } from './ijro-matn'
import { botBloklandi, botdan, chatOl, idOl, kabinetTugmasi, mavzuNomi, type Mazmun, type Tugma, xavfsiz } from './suhbat'

/**
 * Kengashga kelgan murojaatning ijrosi: Kengash uni OTT yetakchisiga yo‘naltiradi, yetakchi murojaatchi bilan bot orqali ishlaydi
 * va natijasini yozadi, Kengash qabul qilib yopadi yoki qayta ishlashga qaytaradi. Har bir qadam `appeal-steps` da qoladi.
 * Yetakchiga murojaatchining telefoni va pochtasi ko‘rsatilmaydi.
 */
export const ijroManzili = (id: number) => `${SITE}/uz/yetakchi/murojaatlar/kengash/${id}`
const raqam = (a: Pick<Appeal, 'id'>) => `${a.id}-raqamli murojaat`

type Yangi = Pick<AppealStep, 'side' | 'kind'> & { by?: string; text?: string; key?: string; hujjat?: number; fayl?: Mazmun['fayl']; nom?: string }
async function qadamYoz(appeal: number, x: Yangi): Promise<AppealStep | null> {
  umumiyTozala()
  const payload = await db()
  if (x.key && (await payload.count({ collection: 'appeal-steps', where: { key: { equals: x.key } }, overrideAccess: true })).totalDocs) return null
  return payload.create({
    collection: 'appeal-steps',
    data: { appeal, side: x.side, kind: x.kind, by: x.by, text: kalitYop(x.text ?? '').slice(0, 5000), key: x.key, hujjat: x.hujjat, fileId: x.fayl?.id, fileName: (x.fayl?.nom ?? x.nom)?.slice(0, 200), fileKind: x.fayl?.tur ?? (x.nom ? 'fayl' : undefined) },
    depth: 0,
    overrideAccess: true,
  })
}
async function yetkaz(chat: TgChat | null, q: Pick<AppealStep, 'id'>, bosh: string, oxir: string, m: Mazmun, tugmalar: Tugma[] = []): Promise<boolean> {
  const payload = await db()
  const belgila = (data: Partial<AppealStep>) => payload.update({ collection: 'appeal-steps', id: q.id, data: data as never, overrideAccess: true })
  if (!chat || chat.blocked || !botYoqilgan()) return (await belgila({ failed: true }), false)
  try {
    const r = await botdan(chat, bosh, oxir, m, tugmalar)
    await belgila({ copy: r.copy, ...(m.yangiFayl ? { fileId: r.fileId, fileKind: m.yangiFayl.rasm ? 'rasm' : 'fayl' } : {}) })
    return true
  } catch (e) {
    logError('murojaat-ijro', e)
    await belgila({ failed: true })
    await botBloklandi(chat.id, e)
    return false
  }
}
const yetakchiga = async (y: Officer | null): Promise<TgChat | null> => {
  const c = y && yetakchiChati(y)
  return c ? chatOl(c) : null
}
/** Ijro holatini bitta amal bilan o‘zgartiradi: ikki kishi bir vaqtda bossa, faqat birinchisi o‘tadi */
async function otkaz(id: number, eski: (string | null)[], set: ReturnType<typeof sql>, place?: string): Promise<boolean> {
  const shart = sql.join(eski.map((x) => (x === null ? sql`"ijro" IS NULL` : sql`"ijro"::text = ${x}`)), sql` OR `)
  const r = await (await drizzle()).execute(sql`UPDATE "appeals" SET ${set}, "ijro_at" = now(), "updated_at" = now() WHERE "id" = ${id} AND (${shart}) ${place === undefined ? sql`` : sql`AND "ijro_place" = ${place}`} RETURNING "id"`)
  return r.rows.length > 0
}
const topish = async (id: number) => (await db()).findByID({ collection: 'appeals', id, depth: 1, overrideAccess: true, disableErrors: true })
type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })

/* ---------- Kengash ---------- */

export async function ijroUzat(id: number, o: { place: string; muddat: string; izoh: string; fayl: boolean; kim: string }): Promise<R> {
  const [a, y] = await Promise.all([topish(id), amaldagiYetakchi(o.place)])
  if (!a) return xato('Murojaat topilmadi.')
  if (!y || !yetakchiChati(y)) return xato('Bu tashkilotda kabinetga ulangan yetakchi yo‘q. Boshqa tashkilotni tanlang yoki murojaatni o‘zingiz ko‘rib chiqing.')
  if (yetakchiChati(y) === idOl(a.tgChat)) return xato('Murojaatni shu yetakchining o‘zi yuborgan. Uni o‘ziga yo‘naltirib bo‘lmaydi.')
  // bitta SQL amali: tashkilot almashishi va yo‘naltirish qadami birga yoziladi. Aks holda yangi yetakchiga bir lahza avvalgi tarix ochilib qolar edi (joriyBosh)
  const matn = kalitYop([`${o.place}: ${y.name}. Muddati: ${nuqtali(o.muddat)}.`, o.izoh].filter(Boolean).join('\n')).slice(0, 5000)
  const r = await (await drizzle()).execute(sql`WITH u AS (
      UPDATE "appeals" SET "ijro" = 'yetakchida', "ijro_place" = ${o.place}, "ijro_muddat" = ${o.muddat}, "ijro_fayl" = ${o.fayl && !!a.file}, "ijro_natija" = NULL, "ijro_yangi" = 1, "status" = 'jarayonda', "ijro_at" = now(), "updated_at" = now()
      WHERE "id" = ${id} AND ("ijro" IS NULL OR "ijro"::text = 'qabul') RETURNING "id"
    ) INSERT INTO "appeal_steps" ("appeal_id", "side", "kind", "by", "text", "updated_at", "created_at") SELECT u."id", 'kengash', 'yonaltirildi', ${o.kim}, ${matn}, now(), now() FROM u RETURNING "id"`)
  if (!r.rows.length) return xato('Murojaat allaqachon yo‘naltirilgan. Sahifani yangilang.')
  const q = { id: Number(r.rows[0].id) }
  const ketdi = await yetkaz(
    await yetakchiga(y),
    q,
    `<b>Hududiy Kengashdan murojaat</b>\n${mavzuNomi(a.type)}, № ${id}\n${xavfsiz(a.name)}\nMuddati: ${nuqtali(o.muddat)}${o.izoh ? `\n\nKengash izohi: ${xavfsiz(o.izoh)}` : ''}`,
    `<i>${idOl(a.tgChat) ? 'Murojaatchiga yozish uchun shu xabarga javob (Reply) yozing. ' : ''}Natijasini kabinetda yozasiz.</i>`,
    { text: a.message },
    [kabinetTugmasi('Kabinetda ochish', ijroManzili(id))],
  )
  const chat = idOl(a.tgChat)
  if (chat) await xabarBer(chat, `${id}-raqamli murojaatingiz ko‘rib chiqish uchun ${o.place} yoshlar yetakchisiga yuborildi: ${y.name}.\n\nU Siz bilan shu yerda bog‘lanishi mumkin, telefon raqamingiz unga ko‘rinmaydi. Ijroni hududiy Kengash nazorat qiladi.`)
  return { ok: true, message: ketdi ? `Yo‘naltirildi: ${y.name}` : `Yo‘naltirildi: ${y.name}. Telegramga xabar bormadi, u kabinetida ko‘radi` }
}

/** Kengash murojaatni qaytarib oladi: yetakchi bilan ish shu yerda to‘xtaydi */
export async function ijroOl(id: number, sabab: string, kim: string): Promise<R> {
  const a = await topish(id)
  if (!a?.ijroPlace) return xato('Murojaat yo‘naltirilmagan.')
  if (!(await otkaz(id, ['yetakchida', 'natija'], sql`"ijro" = NULL, "ijro_yangi" = 0`))) return xato('Holat shu orada o‘zgargan. Sahifani yangilang.')
  const q = (await qadamYoz(id, { side: 'kengash', kind: 'olindi', by: kim, text: sabab }))!
  await yetkaz(await yetakchiga(await amaldagiYetakchi(a.ijroPlace)), q, `<b>${raqam(a)}ni hududiy Kengash o‘ziga oldi</b>`, '', { text: sabab || 'Bu murojaat bo‘yicha boshqa ish talab qilinmaydi.' })
  return { ok: true, message: 'Murojaat Kengashga olindi' }
}

export async function ijroIzoh(id: number, text: string, kim: string): Promise<R> {
  const a = await topish(id)
  if (!a?.ijro || a.ijro === 'qabul' || !a.ijroPlace) return xato('Murojaat yetakchida emas.')
  await (await drizzle()).execute(sql`UPDATE "appeals" SET "ijro_yangi" = COALESCE("ijro_yangi", 0) + 1 WHERE "id" = ${id}`)
  const q = (await qadamYoz(id, { side: 'kengash', kind: 'izoh', by: kim, text }))!
  const ok = await yetkaz(await yetakchiga(await amaldagiYetakchi(a.ijroPlace)), q, `<b>Kengash izohi: ${raqam(a)}</b>`, '<i>Kengashga javob berish uchun shu xabarga javob (Reply) yozing.</i>', { text }, [kabinetTugmasi('Kabinetda ochish', ijroManzili(id))])
  return { ok: true, message: ok ? 'Yetakchiga yuborildi' : 'Saqlandi. Telegramga bormadi, yetakchi kabinetida ko‘radi' }
}

export async function ijroQayta(id: number, text: string, muddat: string, kim: string): Promise<R> {
  const a = await topish(id)
  if (!a?.ijroPlace || !(await otkaz(id, ['natija'], sql`"ijro" = 'yetakchida', "ijro_muddat" = ${muddat}, "ijro_yangi" = COALESCE("ijro_yangi", 0) + 1`))) return xato('Holat shu orada o‘zgargan. Sahifani yangilang.')
  const q = (await qadamYoz(id, { side: 'kengash', kind: 'qayta', by: kim, text: `${text}\nYangi muddat: ${nuqtali(muddat)}.` }))!
  await yetkaz(await yetakchiga(await amaldagiYetakchi(a.ijroPlace)), q, `<b>Natija qayta ishlashga qaytarildi: ${raqam(a)}</b>\nMuddati: ${nuqtali(muddat)}`, '<i>Kengashga javob berish uchun shu xabarga javob (Reply) yozing.</i>', { text }, [kabinetTugmasi('Kabinetda ochish', ijroManzili(id))])
  return { ok: true, message: 'Yetakchiga qaytarildi' }
}

/** Natija qabul qilinadi, murojaat yopiladi; murojaatchiga Kengash tasdiqlagan yakuniy javob boradi */
export async function ijroQabul(id: number, javob: string, kim: string): Promise<R> {
  const a = await topish(id)
  if (!a?.ijroPlace || !(await otkaz(id, ['natija'], sql`"ijro" = 'qabul', "ijro_yangi" = 0, "status" = 'yopildi'`))) return xato('Holat shu orada o‘zgargan. Sahifani yangilang.')
  const q = await qadamYoz(id, { side: 'kengash', kind: 'qabul', by: kim, text: javob })
  const chat = a.tgChat && typeof a.tgChat === 'object' ? a.tgChat : null
  let bordi = true
  if (chat)
    await matnYubor(chat, `${id}-raqamli murojaatingiz ko‘rib chiqildi va yopildi.\n\n${javob}\n\nO‘zbekiston yoshlar ittifoqi Toshkent shahar hududiy Kengashi`, kim, [], true).catch(async () => {
      bordi = false
      if (q) await (await db()).update({ collection: 'appeal-steps', id: q.id, data: { failed: true } as never, overrideAccess: true }).catch(() => null)
    })
  const yc = await yetakchiga(await amaldagiYetakchi(a.ijroPlace))
  if (yc) await xabarBer(yc.id, `Kengash natijangizni qabul qildi: ${raqam(a)} yopildi.`)
  return { ok: true, message: chat && !bordi ? 'Natija qabul qilindi, lekin javob Telegramga bormadi. Uni telefon yoki pochta orqali yetkazing' : chat ? 'Natija qabul qilindi, murojaatchiga javob yuborildi' : 'Natija qabul qilindi. Murojaatchining Telegrami yo‘q: javobni telefon yoki pochta orqali bering' }
}

/**
 * Kengash murojaatga o‘zi javob beradi (yetakchi ijrosida bo‘lmagan murojaat). Javob murojaat tarixida qoladi; `yop` bo‘lsa,
 * murojaat yopiladi. Telegrami yo‘q odamga xodim javobni telefon yoki pochta orqali yetkazadi, matni baribir saqlanadi.
 */
export async function kengashJavobi(id: number, javob: string, yop: boolean, kim: string): Promise<R> {
  const a = await topish(id)
  if (!a) return xato('Murojaat topilmadi.')
  if (a.ijro === 'yetakchida' || a.ijro === 'natija') return xato('Murojaat yetakchi ijrosida. Natijasini qabul qiling yoki uni Kengashga qaytarib oling.')
  const holat = yop ? 'yopildi' : 'jarayonda'
  // bitta amal: tugma ikki marta bosilsa yoki murojaat shu orada yopilsa, javob ikkinchi marta ketmaydi
  const r = await (await drizzle()).execute(sql`UPDATE "appeals" SET "status" = ${holat}::"enum_appeals_status", "updated_at" = now() WHERE "id" = ${id} AND "status" <> 'yopildi' AND ("ijro" IS NULL OR "ijro"::text = 'qabul') RETURNING "id"`)
  if (!r.rows.length) return xato('Murojaat allaqachon yopilgan. Sahifani yangilang.')
  const q = (await qadamYoz(id, { side: 'kengash', kind: 'xabar', by: kim, text: javob }))!
  const chat = a.tgChat && typeof a.tgChat === 'object' ? a.tgChat : null
  if (!chat) return { ok: true, message: `Javob saqlandi${yop ? ', murojaat yopildi' : ''}. Murojaatchining Telegrami yo‘q: javobni telefon yoki pochta orqali yetkazing` }
  try {
    await matnYubor(chat, `${id}-raqamli murojaatingizga javob:\n\n${javob}\n\n${yop ? 'Murojaat ko‘rib chiqildi va yopildi. Savolingiz bo‘lsa, shu yerga yozing.' : 'Murojaat ko‘rib chiqilmoqda.'}`, kim, [], true)
    return { ok: true, message: `Javob yuborildi${yop ? ', murojaat yopildi' : ''}` }
  } catch {
    await (await db()).update({ collection: 'appeal-steps', id: q.id, data: { failed: true } as never, overrideAccess: true }).catch(() => null)
    return { ok: true, message: `Javob saqlandi${yop ? ', murojaat yopildi' : ''}, lekin Telegramga bormadi. Uni telefon yoki pochta orqali yetkazing` }
  }
}
/** Mazmuni yo‘q yoki takroriy murojaat javobsiz yopiladi. Sababi ijro tarixiga yozilmaydi (uni yetakchi ham o‘qiydi), faqat xodimlar jurnalida turadi */
export async function javobsizYop(id: number): Promise<R> {
  const r = await (await drizzle()).execute(sql`UPDATE "appeals" SET "status" = 'yopildi', "updated_at" = now() WHERE "id" = ${id} AND "status" <> 'yopildi' AND ("ijro" IS NULL OR "ijro"::text = 'qabul') RETURNING "id"`)
  umumiyTozala()
  if (!r.rows.length) return xato('Murojaat yetakchi ijrosida yoki allaqachon yopilgan.')
  return { ok: true, message: 'Murojaat javobsiz yopildi, murojaatchiga xabar yuborilmadi' }
}

/* ---------- yetakchi ---------- */

/** Shu OTTga yo‘naltirilgan murojaat; begona yoki Kengash qaytarib olgani — null */
export async function ijroTop(y: Officer, id: number): Promise<Appeal | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null
  const a = await topish(id)
  return a?.ijro && a.ijroPlace === y.place ? a : null
}
export type IjroQator = { id: number; ism: string; mavzu: string; matn: string; holat: NonNullable<Appeal['ijro']>; muddat: string; kech: boolean; yangi: boolean }
export async function ijrolar(y: Officer): Promise<IjroQator[]> {
  const r = await (await db()).find({ collection: 'appeals', where: { and: [{ ijroPlace: { equals: y.place } }, { ijro: { exists: true } }] }, sort: '-ijroAt', limit: 300, depth: 0, pagination: false, overrideAccess: true })
  const bugun = bugunSana()
  return r.docs.map((a) => ({ id: a.id, ism: a.name, mavzu: mavzuNomi(a.type), matn: a.message.slice(0, 240), holat: a.ijro!, muddat: nuqtali(a.ijroMuddat ?? ''), kech: a.ijro === 'yetakchida' && (a.ijroMuddat ?? '9') < bugun, yangi: (a.ijroYangi ?? 0) > 0 }))
}
export const ijroOqildi = async (id: number) => void (await (await drizzle()).execute(sql`UPDATE "appeals" SET "ijro_yangi" = 0 WHERE "id" = ${id} AND COALESCE("ijro_yangi", 0) > 0`))

/** Yetakchi murojaatchiga yozadi */
export async function ijroYozish(y: Officer, a: Appeal, m: Mazmun, key?: string): Promise<R & { takror?: boolean }> {
  if (a.ijro !== 'yetakchida') return xato(a.ijro === 'natija' ? 'Natija yuborilgan: Kengash qarorini kuting.' : 'Murojaat yopilgan.')
  const chat = a.tgChat ? await chatOl(a.tgChat) : null
  if (!chat) return xato('Murojaatchining Telegrami ulanmagan. U bilan bog‘lanish uchun Kengashga izoh yozing.')
  const q = await qadamYoz(a.id, { side: 'yetakchi', kind: 'xabar', by: y.name, text: m.text, key, fayl: m.fayl, nom: m.yangiFayl?.nom })
  if (!q) return { ok: true, takror: true, message: '' }
  const ok = await yetkaz(chat, q, `<b>${xavfsiz(y.name)}, yoshlar yetakchisi</b>\n${a.id}-raqamli murojaatingiz bo‘yicha`, '', m, [{ text: 'Javob yozish', callback_data: `y:a:${a.id}` }])
  return ok ? { ok: true, message: 'Murojaatchiga yuborildi.' } : { ok: false, message: 'Saqlandi, lekin yetkazilmadi: murojaatchi botni to‘xtatib qo‘ygan bo‘lishi mumkin.' }
}
/** Yetakchi Kengashga izoh yoki savol yozadi */
export async function ijroKengashga(y: Officer, a: Appeal, text: string, key?: string): Promise<R> {
  if (a.ijro === 'qabul') return xato('Murojaat yopilgan.')
  await qadamYoz(a.id, { side: 'yetakchi', kind: 'izoh', by: y.name, text, key })
  return { ok: true, message: 'Kengashga yuborildi.' }
}
export async function ijroNatija(y: Officer, a: Appeal, natija: Natija, text: string, fayl?: Mazmun['yangiFayl']): Promise<R> {
  const payload = await db()
  let file: number | undefined
  if (fayl)
    try {
      file = (await payload.create({ collection: 'appeal-files', data: {}, file: { data: fayl.data, mimetype: fayl.mime, name: fayl.nom, size: fayl.data.length }, overrideAccess: true })).id
    } catch (e) {
      if ((e as Error)?.name === 'ValidationError') return xato('Biriktirilgan fayl shikastlangan yoki turi mos emas. Boshqa fayl tanlang.')
      throw e
    }
  if (!(await otkaz(a.id, ['yetakchida'], sql`"ijro" = 'natija', "ijro_natija" = ${natija}::"enum_appeals_ijro_natija", "ijro_yangi" = 0`, y.place))) {
    if (file) await payload.delete({ collection: 'appeal-files', id: file, overrideAccess: true }).catch(() => null)
    return xato('Murojaat holati shu orada o‘zgargan. Sahifani yangilang.')
  }
  await qadamYoz(a.id, { side: 'yetakchi', kind: 'natija', by: y.name, text: `${NATIJA[natija]}.\n${text}`, hujjat: file, nom: fayl?.nom })
  return { ok: true, message: 'Natija Kengashga yuborildi.' }
}
/** Tashkilot vakolatiga kirmasa, yetakchi sababini yozib qaytaradi */
export async function ijroQaytar(y: Officer, a: Appeal, sabab: string): Promise<R> {
  if (!(await otkaz(a.id, ['yetakchida'], sql`"ijro" = NULL, "ijro_yangi" = 0`, y.place))) return xato('Murojaat holati shu orada o‘zgargan. Sahifani yangilang.')
  await qadamYoz(a.id, { side: 'yetakchi', kind: 'qaytardi', by: y.name, text: sabab })
  return { ok: true, message: 'Murojaat Kengashga qaytarildi.' }
}

/* ---------- murojaatchi va bot ---------- */

/** Murojaatchi yetakchiga javob yozdi. Ish yetakchida bo‘lmasa — false: xabar odatdagidek Kengashga boradi */
export async function murojaatchiYozdi(chat: TgChat, id: number, m: Mazmun, key: string): Promise<boolean> {
  const a = await topish(id)
  if (!a?.ijroPlace || (a.ijro !== 'yetakchida' && a.ijro !== 'natija') || idOl(a.tgChat) !== chat.id) return false
  const y = await amaldagiYetakchi(a.ijroPlace)
  if (!y) return false
  const q = await qadamYoz(id, { side: 'murojaatchi', kind: 'xabar', by: a.name, text: m.text, key, fayl: m.fayl })
  if (!q) return true
  await (await drizzle()).execute(sql`UPDATE "appeals" SET "ijro_yangi" = COALESCE("ijro_yangi", 0) + 1 WHERE "id" = ${id}`)
  await yetkaz(await yetakchiga(y), q, `<b>Murojaatchi javob yozdi: № ${id}</b>\n${xavfsiz(a.name)}`, '<i>Javob berish uchun shu xabarga javob (Reply) yozing.</i>', m, [kabinetTugmasi('Kabinetda ochish', ijroManzili(id))])
  return true
}

/** Botda biror qadam nusxasiga yozilgan javob kimga tegishli. Tegishli bo‘lmasa — null */
export async function ijroJavobi(chat: TgChat, javobga: string, m: Mazmun, key: string, y: Officer | null): Promise<R | true | null> {
  const q = (await (await db()).find({ collection: 'appeal-steps', where: { copy: { equals: javobga } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
  if (!q || typeof q.appeal !== 'number') return null
  if (rateLimited(q.side === 'yetakchi' ? chat.chatId : String(y?.id ?? chat.chatId), q.side === 'yetakchi' ? 'azo-yetakchiga' : 'yetakchi-yozish')) return xato('Xabarlar soni ko‘p. Birozdan keyin yozing.')
  if (q.side === 'yetakchi') return (await murojaatchiYozdi(chat, q.appeal, m, key)) || null
  if (!y || !amaldagi(y)) return null
  const a = await ijroTop(y, q.appeal)
  if (!a) return xato('Bu murojaat endi Sizda emas: Kengash uni o‘ziga olgan.')
  if (q.kind === 'izoh' || q.kind === 'qayta') return m.text ? ijroKengashga(y, a, m.text, key) : xato('Kengashga izohni matn bilan yozing. Hujjatni natijaga kabinetda biriktirasiz.')
  const r = await ijroYozish(y, a, m, key)
  return r.takror ? true : r
}

/** Oxirgi yo‘naltirish qadami: yetakchi faqat shundan keyingi tarixni ko‘radi, avval ishlagan boshqa tashkilotning yozishmasi unga ochilmaydi */
export async function joriyBosh(appeal: number): Promise<number> {
  const r = await (await db()).find({ collection: 'appeal-steps', where: { and: [{ appeal: { equals: appeal } }, { kind: { equals: 'yonaltirildi' } }] }, sort: '-id', limit: 1, depth: 0, pagination: false, overrideAccess: true })
  return r.docs[0]?.id ?? Number.MAX_SAFE_INTEGER
}
/** `dan` — shu qadamdan boshlab (yetakchiga); berilmasa, to‘liq tarix (Kengashga) */
export async function qadamlar(id: number, dan = 0): Promise<Qadam[]> {
  const r = await (await db()).find({ collection: 'appeal-steps', where: { and: [{ appeal: { equals: id } }, { id: { greater_than_equal: dan } }] }, sort: 'createdAt', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.map((x) => ({ id: x.id, tomon: x.side, tur: x.kind, kim: x.by ?? '', matn: x.text ?? '', vaqt: x.createdAt, fayl: x.hujjat || x.fileId ? (x.fileName ?? 'Fayl') : '', rasm: x.fileKind === 'rasm', xato: !!x.failed }))
}

/** Har daqiqada: muddatidan bir kun oldin va muddat o‘tganda yetakchiga bittadan eslatma (09:00 dan keyin) */
export async function ijroEslat(soat: number): Promise<void> {
  if (!botYoqilgan() || soat < 9 || soat > 20) return
  const d = await drizzle()
  const ertaga = new Date(Date.parse(bugunSana()) + 86400_000).toISOString().slice(0, 10)
  const r = await d.execute(sql`SELECT "id", "ijro_place" AS place, "ijro_muddat" AS muddat FROM "appeals" WHERE "ijro" = 'yetakchida' AND "ijro_muddat" <= ${ertaga} LIMIT 100`)
  for (const x of r.rows as { id: number; place: string; muddat: string }[]) {
    const kech = x.muddat < bugunSana()
    // avval kimga borishi aniqlanadi: yetakchi hali yo‘q bo‘lsa, kalit band qilinmaydi va yangi yetakchi ham eslatma oladi
    const chat = await yetakchiga(await amaldagiYetakchi(x.place))
    if (!chat || chat.blocked) continue
    const band = await d.execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${`ijro-eslat:${x.id}:${x.muddat}:${kech ? 'kech' : 'oldin'}`}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    // navbat orqali: Telegram vaqtincha ishlamasa ham eslatma yo‘qolmaydi
    await xabarBer(chat.id, kech ? `${x.id}-raqamli murojaat ijrosining muddati o‘tdi: ${nuqtali(x.muddat)}. Natijasini Kengashga yozing.` : `${x.id}-raqamli murojaat ijrosining muddati yaqin: ${nuqtali(x.muddat)}. Natijasini Kengashga yozishni unutmang.`, [{ text: 'Kabinetda ochish', url: ijroManzili(x.id) }])
  }
}
