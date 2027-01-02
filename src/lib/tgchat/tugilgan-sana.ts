import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { TUMANLAR } from '@/config/tumanlar'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { azolikBer, type AzolikNatija, blokOgohi, shaxsYozuvlari, tugYoz } from '@/lib/guvohnoma/rahbar-azolik'
import { ismShakli } from '@/lib/ism'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { sanaOqi } from '@/lib/tabrik/tugilgan/sana-oqi'
import { AZOLIGI_BOR, JOYI_BOR, SANASI_BOR, TOLIQMAS } from '@/lib/tabrik/tugilgan/sana-sql'
import { kunOy, OYLAR } from '@/lib/tabrik/tugilgan/umumiy'
import { davlatTogri, TUG_HUDUDLAR, tugJoyMatni, tugJoyOqi, TUMANSIZ, XORIJ } from '@/lib/tug-joy'
import type { TgChat } from '@/payload-types'

import { botYoqilgan, tg, vaqtincha } from './api'
import { BLOK_OGOH, BLOK_RAD } from './blok-matn'
import { db, drizzle, matnYubor, type Tugma, yoz } from './yozish'

/**
 * Yetakchi va koordinatorlarning tug‘ilgan sanasi, joyi, a’zoligi va surati: bot nima yetishmasa, shuni ketma-ket so‘raydi. Sana (yil, oy, kun),
 * viloyat va tuman tugmadan tanlanadi (sanani yozib yuborsa ham tushuniladi), shundan keyin a’zolik guvohnomasi o‘zi chiqadi. Rozilik faqat botni bloklagandan so‘raladi. Xuddi shu ma’lumot
 * kabinetdagi “Ma’lumotlarim”da ham to‘ldiriladi.
 * Belgilar `tg_notices`da (tozalanmaydi):
 *   tugilgan-sana:yoqilgan — administrator so‘rashni yoqqan;
 *   tugilgan-sana:{chat} — so‘ralgan; `matn`: “soraldi”, “eslatildi1…3” yoki “tugadi” (hamma javob olingan);
 *   tugilgan-sana:{chat}:azo — a’zolik masalasi hal qilingan (`matn` — natijasi);
 *   tugilgan-sana:{chat}:davlat — chet elda tug‘ilgan: davlat nomini yozishi kutilmoqda.
 * Tugmalar: b:y[:<bosh yil>] yillar, b:m:<yil> oylar, b:k:<yil>:<oy> kunlar, b:d:<YYYYMMDD> kun tanlandi, b:h:<YYYYMMDD> sana to‘g‘ri, b:v viloyatlar, b:v:<i> viloyat, b:t:<i>:<j> tuman, b:a a’zolikka rozilik.
 */
const YOQILGAN = 'tugilgan-sana:yoqilgan'
const kalit = (chat: number) => `tugilgan-sana:${chat}`
const BIR_DAQIQADA = 20
const ESLATMA_KUN = 3
const ESLATMA_SONI = 3
const NAMUNA = 'Masalan: 15.03.2004'
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `b:${d}` })
const PROFIL: Tugma = { text: 'Kabinetda to‘ldirish', url: `${SITE}/uz/kabinet/malumotlarim#tugilgan` }
const USTAV = `${SITE}/uz/hujjatlar/normativ/ustav`

/** Amaldagi guvohnomasi bor yoki arizasi ko‘rib chiqilayotgan rahbarlar */
export const FAOL = sql`((o."status" = 'qabul' AND o."cert_no" IS NOT NULL AND o."cert_revoked_at" IS NULL AND (o."cert_valid_until" IS NULL OR o."cert_valid_until" >= to_char(now() AT TIME ZONE 'Asia/Tashkent', 'YYYY-MM-DD'))) OR (o."status" IN ('yangi', 'tavsiya') AND o."cert_no" IS NULL))`
const QATOR = sql`FROM "officers" o JOIN "tg_chats" c ON c."id" = o."tg_chat_id" AND c."blocked" IS NOT TRUE
  LEFT JOIN "tg_notices" n ON n."key" = 'tugilgan-sana:' || c."id" WHERE ${FAOL}`
const KERAK = () => sql`${QATOR} AND ${TOLIQMAS()}`

type Rahbar = { id: number; firstName: string; lastName: string; patronymic: string }
/** Shu hisobdagi rahbar: avval ma’lumoti yetishmaydigani */
async function rahbari(chat: number): Promise<(Rahbar & { kerak: boolean }) | null> {
  const r = (await (await drizzle()).execute(sql`SELECT o."id", o."first_name" i, o."last_name" f, o."patronymic" ota, ${TOLIQMAS()} kerak ${QATOR} AND c."id" = ${chat} ORDER BY kerak DESC, (o."status" = 'qabul') DESC, o."id" DESC LIMIT 1`)).rows[0]
  return r ? { id: Number(r.id), firstName: String(r.i), lastName: String(r.f), patronymic: String(r.ota ?? ''), kerak: !!r.kerak } : null
}
const holati = async (chat: number) => (await (await drizzle()).execute(sql`SELECT "matn" FROM "tg_notices" WHERE "key" = ${kalit(chat)}`)).rows[0]?.matn as string | undefined
const qoy = async (key: string, matn: string) => void (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${key}, ${matn}, now(), now()) ON CONFLICT ("key") DO UPDATE SET "matn" = EXCLUDED."matn", "updated_at" = now()`))
const ochir = async (key: string) => void (await (await drizzle()).execute(sql`DELETE FROM "tg_notices" WHERE "key" = ${key}`))

export type SorovHolati = { yoqilgan: boolean; /** ma’lumoti yoki a’zoligi yetishmaydigan hamma */ kerak: number; soralmagan: number; kutilmoqda: number; toldirgan: number }
export async function sorovHolati(): Promise<SorovHolati> {
  const r = (await (await drizzle()).execute(sql`SELECT (SELECT count(*)::int FROM "tg_notices" WHERE "key" = ${YOQILGAN}) yoq, (SELECT count(*)::int FROM "tg_notices" s JOIN "tg_chats" h ON s."key" = 'tugilgan-sana:' || h."id" WHERE h."blocked" IS NOT TRUE) soralgan,
      count(*)::int kerak, count(*) FILTER (WHERE s.h IS NULL)::int soralmagan FROM (SELECT DISTINCT c."id", n."matn" h ${KERAK()}) s`)).rows[0]
  return { yoqilgan: Number(r.yoq) > 0, kerak: Number(r.kerak), soralmagan: Number(r.soralmagan), kutilmoqda: Number(r.kerak) - Number(r.soralmagan), toldirgan: Math.max(0, Number(r.soralgan) - (Number(r.kerak) - Number(r.soralmagan))) }
}
export const sorovYoqish = async (kim: string) => void (await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${YOQILGAN}, ${kim}, now(), now()) ON CONFLICT ("key") DO NOTHING`))
export const sorovOchirish = () => ochir(YOQILGAN)

export const toliq = (s: string) => `${s.slice(0, 4)}-yil ${kunOy(s)}`
const NATIJA: Record<AzolikNatija, string> = {
  bor: '',
  berildi: ' A’zolik guvohnomangiz tayyorlanmoqda, u shu suhbatga keladi.',
  tekshir: ' A’zolik arizangizni Kengash tekshiradi, natijasi shu suhbatga keladi.',
  yosh: ' A’zolik guvohnomasi yetakchi yoki koordinator guvohnomangiz bilan birga beriladi.',
  band: ' Bu Telegram hisobi bilan boshqa shaxsga a’zolik guvohnomasi berilgan. Kengash Siz bilan bog‘lanadi.',
  ogohlantirish: '',
  blok: ` ${BLOK_RAD}`,
  malumotsiz: '',
  hisobsiz: '',
}

// uzun nom tugmaga sig‘maydi
export const HUDUDLAR = TUG_HUDUDLAR.map((x, i) => cb(x.replace(' Respublikasi', ''), `v:${i}`))

const azoBelgisi = async (chat: number) => (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${`${kalit(chat)}:azo`}`)).rows.length > 0
/** Botni bir marta bloklagan: a’zolik guvohnomasi faqat qoidani o‘qib, “Roziman”ni bosgandan keyin beriladi */
const ogohi = async (chat: number) => blokOgohi(await (await db()).findByID({ collection: 'tg-chats', id: chat, depth: 0, overrideAccess: true }))
/** Sanasi va joyi bor, a’zoligi yo‘q: guvohnoma so‘ramasdan o‘zi beriladi (2027-01-02 qarori) */
async function azolikTayyor(chat: number, r: Rahbar): Promise<boolean> {
  const { tug, amalda } = await shaxsYozuvlari(chat, r)
  return !amalda && !!tug.birthDate && !!tug.birthRegion && !(await azoBelgisi(chat)) && !(await ogohi(chat))
}

/** Hozir yetishmaydigan narsa bo‘yicha navbatdagi savol; hammasi bor bo‘lsa — null */
async function savol(chat: number, r: Rahbar): Promise<{ text: string; tugma: Tugma[] } | null> {
  const { tug, amalda, rahbar } = await shaxsYozuvlari(chat, r)
  if (!tug.birthDate) return { text: 'Tug‘ilgan sanangizni tanlang: avval yil, keyin oy va kun.', tugma: [cb('Sanani tanlash', 'y'), PROFIL] }
  if (!tug.birthRegion) return { text: 'Tug‘ilgan hududingizni tanlang. Chet elda tug‘ilgan bo‘lsangiz, “Xorijiy davlat”ni bosing.', tugma: HUDUDLAR }
  if (!amalda && !(await azoBelgisi(chat)) && (await ogohi(chat))) return { text: `Tug‘ilgan sanangiz: ${toliq(tug.birthDate)}.\nTug‘ilgan joyingiz: ${tugJoyMatni(tug)}.\n\nOxirgi qadam: Ittifoqning har bir yetakchi va koordinatori a’zolik guvohnomasiga ega bo‘ladi. Ustav: ${USTAV}\n\n“Roziman”ni bossangiz, Ustav bilan tanishganingizni va Ittifoqqa a’zo bo‘lishga roziligingizni bildirasiz.\n\n${BLOK_OGOH}`, tugma: [cb('Roziman', 'a'), cb('Tug‘ilgan joyni o‘zgartirish', 'v')] }
  if (rahbar.some((o) => !o.photo && o.post !== 'hududiy' && (o.status === 'yangi' || o.status === 'tavsiya' || guvohnomaHolati(o, bugunSana()) === 'haqiqiy')))
    return { text: 'Guvohnomangizda suratingiz yo‘q. Yetakchi va koordinatorlarning guvohnomasi suratli bo‘ladi, surat saytda ham ko‘rsatiladi.\n\nRasmiy kiyimda, oq fonda tushgan suratingizni kabinetingizdagi “Ma’lumotlarim” bo‘limida yuklang.', tugma: [{ text: 'Suratni yuklash', url: `${SITE}/uz/kabinet/malumotlarim` }] }
  return null
}

/* Sana tugmalari: yil → oy → kun */
const YILLAR = 32
const ikki = (n: number) => String(n).padStart(2, '0')
export type Tanlov = { text: string; tugma: Tugma[]; ustun: number; /** alohida qatorda turadigan “qaytish” tugmasi */ orqa?: Tugma }
export function yillar(oxiri: number): Tanlov {
  const eng = Number(bugunSana().slice(0, 4)) - 14
  const yil = Math.min(Math.max(oxiri, eng - 2 * YILLAR + 1), eng)
  return { text: 'Tug‘ilgan yilingizni tanlang.', ustun: 4, tugma: Array.from({ length: YILLAR }, (_, i) => cb(String(yil - i), `m:${yil - i}`)), orqa: yil === eng ? cb('Avvalgi yillar', `y:${eng - YILLAR}`) : cb('Keyingi yillar', 'y') }
}
export const oylar = (y: number): Tanlov => ({ text: `${y}-yil. Tug‘ilgan oyingizni tanlang.`, ustun: 3, tugma: [...OYLAR.map((o, i) => cb(o[0].toUpperCase() + o.slice(1), `k:${y}:${i + 1}`))], orqa: cb('Yillarga qaytish', 'y') })
export const kunlar = (y: number, o: number): Tanlov => ({ text: `${y}-yil ${OYLAR[o - 1]}. Tug‘ilgan kuningizni tanlang.`, ustun: 7, tugma: [...Array.from({ length: new Date(Date.UTC(y, o, 0)).getUTCDate() }, (_, i) => cb(String(i + 1), `d:${y}${ikki(o)}${ikki(i + 1)}`))], orqa: cb('Oylarga qaytish', `m:${y}`) })
export const tasdiq = (sana: string) => ({ text: `Tug‘ilgan sanangiz: ${toliq(sana)}. To‘g‘rimi?`, tugma: [cb('Ha, to‘g‘ri', `h:${sana.replaceAll('-', '')}`), cb('Boshqa sana', 'y')] })

export const korsat = (chat: TgChat, msg: number | undefined, text: string, tugma: Tugma[] = [], ustun = 2, orqa?: Tugma) =>
  msg
    ? tg('editMessageText', { chat_id: chat.chatId, message_id: msg, text, link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: tugma.flatMap((_, i) => (i % ustun ? [] : [tugma.slice(i, i + ustun)])).concat(orqa ? [[orqa]] : []) } }).catch(() => matnYubor(chat, text, undefined, orqa ? [...tugma, orqa] : tugma))
    : matnYubor(chat, text, undefined, orqa ? [...tugma, orqa] : tugma)

/** Javob saqlangach: yana so‘raladigani bo‘lsa so‘raladi, bo‘lmasa yakunlanadi */
async function davom(chat: TgChat, r: Rahbar, msg: number | undefined, bosh: string): Promise<void> {
  if (await azolikTayyor(chat.id, r)) return yakun(chat, r, msg, bosh)
  const s = await savol(chat.id, r)
  // rozilik xabarida sana ham, joy ham yozilgan: “saqlandi” deb takrorlanmaydi
  if (s) return void (await korsat(chat, msg, s.tugma[0] && 'callback_data' in s.tugma[0] && s.tugma[0].callback_data === 'b:a' ? s.text : `${bosh}\n\n${s.text}`, s.tugma))
  await yakun(chat, r, msg, bosh)
}
async function yakun(chat: TgChat, r: Rahbar, msg: number | undefined, bosh: string): Promise<void> {
  const n = await azolikBer(r.id, true)
  if (n !== 'malumotsiz') await qoy(`${kalit(chat.id)}:azo`, n)
  const s = await savol(chat.id, r) // surati yo‘q bo‘lsa, oxirida shu so‘raladi
  if (!s) await qoy(kalit(chat.id), 'tugadi')
  await korsat(chat, msg, `${bosh}${NATIJA[n]}${s ? `\n\n${s.text}` : ''}`, s?.tugma)
}

const SALOM = (ism: string, eslatma: boolean) =>
  `Hurmatli ${ism}!\n\n${eslatma ? 'Ma’lumotlaringiz hali to‘liq emas. ' : `Ittifoqning har bir yetakchi va koordinatori a’zolik guvohnomasiga ega bo‘ladi: ma’lumotni to‘ldirsangiz, u o‘zi beriladi. Ustav: ${USTAV}\n\n`}Bu bir daqiqa vaqt oladi. Ma’lumot saytda ko‘rsatilmaydi.`

async function bittasidanSora(id: number, eslatma: boolean): Promise<boolean> {
  const r = await rahbari(id)
  const s = r?.kerak ? await savol(id, r) : null
  if (!r || !s) return false
  const chat = await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true })
  const ism = [r.firstName, r.patronymic].map((x) => ismShakli(x.trim())).filter(Boolean).join(' ')
  await matnYubor(chat, `${SALOM(ism, eslatma)}\n\n${s.text}`, undefined, s.tugma)
  return true
}
/** Ma’lumoti yo‘q arizani tasdiqlashga urinilganda arizachidan darhol so‘raladi (hali so‘ralmagan bo‘lsa) */
export async function hozirSora(chat: number): Promise<void> {
  if (!botYoqilgan() || (await holati(chat))) return
  await qoy(kalit(chat), 'soraldi')
  await bittasidanSora(chat, false).catch((e) => logError('tugilgan-sana', e))
}

/** Sanasi va joyi bor, lekin a’zoligi yo‘q amaldagi yetakchi va koordinatorlarga a’zolik guvohnomasi so‘ramasdan beriladi */
export async function azolikTarqat(): Promise<number> {
  const l = (await (await drizzle()).execute(sql`SELECT DISTINCT ON (c."id") o."id", c."id" chat ${QATOR} AND o."status" = 'qabul' AND ${SANASI_BOR} AND ${JOYI_BOR} AND NOT ${AZOLIGI_BOR()} AND COALESCE(c."blok_soni", 0) <> 1
    AND NOT EXISTS (SELECT 1 FROM "tg_notices" q WHERE q."key" = 'tugilgan-sana:' || c."id" || ':azo') ORDER BY c."id", o."id" DESC LIMIT 5`)).rows as { id: number; chat: number }[]
  let n = 0
  for (const x of l) {
    const r = await azolikBer(Number(x.id)).catch((e) => (logError('rahbar-azolik', e), null))
    // xato bo‘lsa ham belgilanadi: har daqiqada qayta urinilmasin, qolganini xodim ko‘radi
    await qoy(`${kalit(Number(x.chat))}:azo`, r ?? 'xato')
    if (r === 'berildi') n++
  }
  return n
}

/** Navbatdagilardan so‘raydi, bir martada `BIR_DAQIQADA` tadan. To‘ldirmaganlarga har 3 kunda, 3 martagacha eslatadi */
export async function sanaSora(soat: number): Promise<number> {
  if (!botYoqilgan() || soat < 9 || soat >= 21) return 0
  const d = await drizzle()
  if (!(await d.execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${YOQILGAN}`)).rows.length) return 0
  await azolikTarqat()
  const l = (await d.execute(sql`SELECT * FROM (SELECT DISTINCT c."id", n."matn" h, n."updated_at" vaqt ${KERAK()}) x
    WHERE x.h IS NULL OR (x.h NOT IN ('tugadi', 'rad', ${`eslatildi${ESLATMA_SONI}`}) AND x.vaqt < now() - make_interval(days => ${ESLATMA_KUN})) ORDER BY x.h NULLS FIRST, x."id" LIMIT ${BIR_DAQIQADA}`)).rows as { id: number; h: string | null }[]
  let n = 0
  for (const x of l) {
    const yangi = x.h ? `eslatildi${(Number(/\d$/.exec(x.h)?.[0]) || 0) + 1}` : 'soraldi'
    // belgi yuborishdan oldin qo‘yiladi: server o‘rtada to‘xtasa ham ikki marta so‘ralmaydi
    const band = x.h
      ? await d.execute(sql`UPDATE "tg_notices" SET "matn" = ${yangi}, "updated_at" = now() WHERE "key" = ${kalit(x.id)} AND "matn" = ${x.h} RETURNING "key"`)
      : await d.execute(sql`INSERT INTO "tg_notices" ("key", "matn", "updated_at", "created_at") VALUES (${kalit(x.id)}, ${yangi}, now(), now()) ON CONFLICT ("key") DO NOTHING RETURNING "key"`)
    if (!band.rows.length) continue
    try {
      if (await bittasidanSora(x.id, !!x.h)) n++
    } catch (e) {
      if (!vaqtincha(e)) continue // bloklagan bo‘lsa, matnYubor o‘zi belgilagan
      // aniq bormagan: keyingi daqiqada qayta uriniladi
      if (x.h) await d.execute(sql`UPDATE "tg_notices" SET "matn" = ${x.h}, "updated_at" = now() - make_interval(days => ${ESLATMA_KUN + 1}) WHERE "key" = ${kalit(x.id)}`)
      else await ochir(kalit(x.id))
      break
    }
  }
  return n
}

export const YOL = { yil: `Yilini ham yozing. ${NAMUNA}`, notogri: `Bunday sana yo‘q. Kun, oy va yilni tekshirib, qaytadan yozing. ${NAMUNA}`, yosh: `Yilida xato borga o‘xshaydi. Tekshirib, qaytadan yozing. ${NAMUNA}` }

/** So‘ralgan odam sana (yoki davlat nomini) yozdimi. O‘xshamasa yoki undan so‘ralmagan bo‘lsa — false: xabar odatdagi yo‘ldan boradi */
export async function sanaMatni(chat: TgChat, matn: string, key: string): Promise<boolean> {
  const sana = sanaOqi(matn, bugunSana())
  const nom = sana ? '' : toJoriyAlifbo(matn.trim().replace(/\s+/g, ' ')).slice(0, 100)
  if (!sana && !davlatTogri(nom)) return false
  if (!(await holati(chat.id))) return false
  const davlat = !sana && (await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${`${kalit(chat.id)}:davlat`} AND "updated_at" > now() - interval '1 day'`)).rows.length > 0
  if (!sana && !davlat) return false
  const r = await rahbari(chat.id)
  if (!r) return false
  const { tug, amalda } = await shaxsYozuvlari(chat.id, r)
  // sanasi bor odamning boshqa sanasi (masalan, tadbir kuni) Kengashga yozgan gapi bo‘lishi mumkin; guvohnomadagi sana esa kabinetda tuzatiladi
  if (sana && (('xato' in sana && tug.birthDate) || amalda?.birthDate)) return false
  if (!(await yoz(chat.id, { dir: 'in', text: matn.slice(0, 200), key, botda: true }))) return true
  if (!sana) {
    await ochir(`${kalit(chat.id)}:davlat`)
    await tugYoz(chat.id, r, { birthRegion: XORIJ, birthDistrict: nom })
    await davom(chat, r, undefined, `Tug‘ilgan joyingiz saqlandi: ${nom}.`)
  } else if ('xato' in sana) await matnYubor(chat, YOL[sana.xato])
  else await matnYubor(chat, tasdiq(sana.sana).text, undefined, tasdiq(sana.sana).tugma)
  return true
}

export async function sanaTugma(chat: TgChat, data: string, msg?: number): Promise<string | undefined> {
  if (!(await holati(chat.id))) return undefined
  const r = await rahbari(chat.id)
  if (!r) return undefined
  const y = await shaxsYozuvlari(chat.id, r)
  const q = /^b:(?:y(?::(\d{4}))?|m:(\d{4})|k:(\d{4}):(1[0-2]|[1-9])|d:(\d{4})(\d{2})(\d{2}))$/.exec(data)
  if (q) {
    const t: Tanlov = q[2] ? oylar(Number(q[2])) : q[3] ? kunlar(Number(q[3]), Number(q[4])) : q[5] ? { ...tasdiq(`${q[5]}-${q[6]}-${q[7]}`), ustun: 2 } : yillar(Number(q[1]) || 9999)
    return void (await korsat(chat, msg, t.text, t.tugma, t.ustun, t.orqa))
  }
  if (data === 'b:v') return void (await korsat(chat, msg, 'Tug‘ilgan hududingizni tanlang.', HUDUDLAR))
  if (data === 'b:a') {
    if (!y.tug.birthDate || !y.tug.birthRegion) return void (await davom(chat, r, msg, 'Avval ma’lumotlaringizni to‘ldiring.'))
    await yakun(chat, r, msg, 'Rahmat! Ma’lumotlaringiz to‘liq saqlandi.')
    return 'Qabul qilindi'
  }
  const s = /^b:h:(\d{4})(\d{2})(\d{2})$/.exec(data)
  if (s) {
    const sana = `${s[1]}-${s[2]}-${s[3]}`
    const t = sanaTogri(sana) ? sanaOqi(sana, bugunSana()) : null
    if (!t || 'xato' in t) return undefined
    if (y.amalda?.birthDate) return void (await korsat(chat, msg, 'Tug‘ilgan sanangiz a’zolik guvohnomangizda yozilgan. Xato bo‘lsa, kabinetdagi “Ma’lumotlarim” bo‘limida tuzatishga yuboring.'))
    await tugYoz(chat.id, r, { birthDate: t.sana })
    await davom(chat, r, msg, `Tug‘ilgan sanangiz saqlandi: ${toliq(t.sana)}.`)
    return 'Saqlandi'
  }
  const v = /^b:([vt]):(\d{1,2})(?::(\d{1,2}))?$/.exec(data)
  const hudud = v && TUG_HUDUDLAR[Number(v[2])]
  if (!v || !hudud) return undefined
  if (v[1] === 'v' && hudud !== TUMANSIZ) {
    if (hudud === XORIJ) {
      await qoy(`${kalit(chat.id)}:davlat`, 'kut')
      return void (await korsat(chat, msg, 'Tug‘ilgan davlatingiz nomini lotin yozuvida yozib yuboring. Masalan: Qozog‘iston', [cb('Hududlarga qaytish', 'v')]))
    }
    await ochir(`${kalit(chat.id)}:davlat`)
    return void (await korsat(chat, msg, `${hudud}. Tug‘ilgan tuman yoki shahringizni tanlang.`, TUMANLAR[hudud].map((x, j) => cb(x, `t:${v[2]}:${j}`)), 2, cb('Hududlarga qaytish', 'v')))
  }
  const joy = tugJoyOqi(hudud, TUMANLAR[hudud]?.[Number(v[3])] ?? '')
  await ochir(`${kalit(chat.id)}:davlat`)
  if ('xato' in joy) return undefined
  await tugYoz(chat.id, r, joy)
  await davom(chat, r, msg, `Tug‘ilgan joyingiz saqlandi: ${tugJoyMatni(joy)}.`)
  return 'Saqlandi'
}

/** Har daqiqada: yoqilgan bo‘lsa, ma’lumoti to‘liq bo‘lmaganlardan so‘raladi. Keyin qo‘shilganlardan ham o‘zi so‘raydi */
export function sanaTaymeri(): void {
  let band = false
  setInterval(() => {
    if (band) return
    band = true
    void sanaSora(new Date(Date.now() + 5 * 3600 * 1000).getUTCHours())
      .catch((e) => logError('tugilgan-sana', e))
      .finally(() => (band = false))
  }, 60_000)
}
