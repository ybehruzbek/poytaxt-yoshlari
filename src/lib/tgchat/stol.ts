import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { xodimNomidan } from '@/lib/boshqaruv/auth'
import { qidir } from '@/lib/boshqaruv/qidiruv-actions'
import { logError } from '@/lib/log-error'
import type { TgChat, User } from '@/payload-types'

import { tg } from './api'
import { panelTugmasi, xodimTop } from './panel'
import { type Amal, type Karta, stolBolimi, type StolBolimi, stolSonlari, topilmaKartasi, xodimBolimlari } from './stol-bolim'
import { almashtir, SOATLAR, sozlamaOqi, type StolSozlama } from './stol-sozlama'
import { azolarStatistikasi, tashrifStatistikasi } from './stol-statistika'
import { xodimHisoboti } from './xodim'
import { xavfsiz } from './xodim-matn'
import { drizzle } from './yozish'

/**
 * Xodimning botdagi ish stoli. Suhbatda bitta xabar turadi va shu xabarning o‘zi almashadi: menyu → bo‘lim → ariza → natija.
 * Bo‘limlar va qarorlar — stol-bolim.ts. Tugmalar: s:menyu, s:<bo‘lim>, s:<bo‘lim>:<amal>:<ariza>[:<iz yoki sabab>], s:q, s:st, s:soz.
 */
type Tugma = { text: string; callback_data: string } | ReturnType<typeof panelTugmasi>
/** `kut` — xodimdan kutilayotgan matn: qidiruv, rad sababi yoki javob; `kor` — navbatda turgan joyi */
type Kut = { tur: 'q' | 'rad' | 'jv'; b?: string; id?: string; at: number; matn?: string; /** javob yoki sabab so‘ralganda ko‘ringan holat */ iz?: string }
type Holat = { msg?: number; surat?: boolean; kut?: Kut; kor?: { b: string; id: string; at: string }; eslatma?: number }
type Korinish = { matn: string; tugmalar: Tugma[][]; surat?: Buffer | null }

export const MENYU_MATNI = 'Asosiy menyu'
const MENYU_BUYRUQ = /^(?:\/menyu(?:@\w+)?|asosiy menyu)\s*$/i
const KUTISH = 15 * 60_000
const ADMINGA = 'Bu bo‘lim bo‘yicha qarorni faqat administrator qabul qiladi.'
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `s:${d}` })
const MENYU = cb('Menyu', 'menyu')
const kursiv = (s: string) => (s ? `<i>${xavfsiz(s)}</i>\n\n` : '')

/** Bot bilan ishlaydigan xodim: panelga bog‘langan administrator yoki operator. Huquqi har safar bazadan o‘qiladi */
export async function stolXodimi(chatId: string): Promise<User | null> {
  const u = await xodimTop(chatId)
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}
const holat = (u: User): Holat => (u.tgStol && typeof u.tgStol === 'object' && !Array.isArray(u.tgStol) ? (u.tgStol as Holat) : {})
async function holatQoy(u: User, yangi: Partial<Holat>): Promise<void> {
  const h = { ...holat(u), ...yangi }
  u.tgStol = h as never
  await (await drizzle()).execute(sql`UPDATE "users" SET "tg_stol" = ${JSON.stringify(h)}::jsonb WHERE "id" = ${u.id}`)
}

/** Telegram 4096 belgidan uzun xabarni qabul qilmaydi. Teglar yarmida uzilmasligi uchun uzun matn belgilarsiz qisqartiriladi */
const sigdir = (s: string) => (s.length <= 4000 ? s : `${s.replace(/<[^>]+>/g, '').slice(0, 3900).replace(/&[^;\s]{0,6}$/, '')}…`)

/** Ochiq turgan xabarni almashtiradi. Matnli xabar suratliga aylanmaydi: bunday paytda eskisi o‘chib, o‘rniga yangisi chiqadi */
async function korsat(u: User, k0: Korinish, yangidan = false): Promise<void> {
  // surat ostidagi matn 1024 belgidan oshmaydi: uzun matn suratsiz, to‘liq ko‘rsatiladi
  const k = k0.surat && k0.matn.length > 1000 ? { ...k0, surat: null } : k0
  const h = holat(u)
  const chat_id = u.tgId!
  const reply_markup = { inline_keyboard: k.tugmalar }
  const text = sigdir(k.matn)
  const rasm = (nom: string) => {
    const fd = new FormData()
    fd.set('chat_id', chat_id)
    fd.set('reply_markup', JSON.stringify(reply_markup))
    fd.set(nom, new Blob([new Uint8Array(k.surat!)], { type: 'image/jpeg' }), 'surat.jpg')
    return fd
  }
  if (h.msg && !yangidan) {
    try {
      if (!k.surat && !h.surat) {
        await tg('editMessageText', { chat_id, message_id: h.msg, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true } })
        return
      }
      if (k.surat && h.surat) {
        const fd = rasm('surat')
        fd.set('message_id', String(h.msg))
        fd.set('media', JSON.stringify({ type: 'photo', media: 'attach://surat', caption: text, parse_mode: 'HTML' }))
        await tg('editMessageMedia', fd, 60_000)
        return
      }
    } catch (e) {
      // mazmuni o‘zgarmagan — xato emas; xabar o‘chirilgan bo‘lsa, pastda yangisi yuboriladi
      if (/not modified/i.test(String((e as Error)?.message))) return
    }
  }
  let r: { message_id: number }
  if (k.surat) {
    const fd = rasm('photo')
    fd.set('caption', text)
    fd.set('parse_mode', 'HTML')
    fd.set('protect_content', 'true') // arizachining surati boshqaga uzatilmaydi
    r = await tg('sendPhoto', fd, 60_000)
  } else r = await tg('sendMessage', { chat_id, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true } })
  await holatQoy(u, { msg: r.message_id, surat: !!k.surat })
  if (h.msg) await tg('deleteMessage', { chat_id, message_id: h.msg }).catch(() => null)
}

async function menyu(u: User): Promise<Korinish> {
  const n = await stolSonlari()
  const l = xodimBolimlari(u)
  const kut = l.reduce((s, b) => s + n[b.k], 0)
  const t = (b: StolBolimi) => cb(n[b.k] > 0 ? `${b.t} (${n[b.k]})` : b.t, b.k)
  const keng = l.filter((b) => b.k === 'yet' || b.k === 'tah')
  const qolgan = l.filter((b) => !keng.includes(b)).map(t)
  return {
    matn: `<b>${MENYU_MATNI}</b>\n${kut > 0 ? `Kutayotgan ishlar: ${kut}` : 'Hammasi ko‘rib chiqilgan'}`,
    tugmalar: [
      ...keng.map((b) => [t(b)]),
      ...qolgan.flatMap((_, i) => (i % 2 ? [] : [qolgan.slice(i, i + 2)])),
      [cb('A’zolar va qidiruv', 'q'), cb('Statistika', 'st')],
      [cb('Sozlamalar', 'soz'), panelTugmasi('To‘liq panel', '/boshqaruv')],
    ],
  }
}

/** Pastdagi doimiy “Asosiy menyu” tugmasi bir marta qo‘yiladi, keyin menyu xabari yangilanib turadi */
export async function stolOch(u: User): Promise<void> {
  if (!holat(u).msg) await tg('sendMessage', { chat_id: u.tgId, text: 'Ish stolingiz tayyor. Istalgan paytda pastdagi “Asosiy menyu” tugmasini bosing.', reply_markup: { keyboard: [[{ text: MENYU_MATNI }]], resize_keyboard: true, is_persistent: true } })
  await holatQoy(u, { kut: undefined })
  // menyu doim suhbatning eng pastida turishi uchun qaytadan chiqadi, eskisi o‘chadi
  await korsat(u, await menyu(u), true)
}

/* ---------- navbat ---------- */

const amalTugmasi = (b: StolBolimi, id: string, iz: string, a: Amal) => cb(a.t, a.rad ? `${b.k}:rad:${id}` : a.javob ? `${b.k}:jv:${id}` : `${b.k}:${a.sora ? 'sr' : 'bj'}:${id}:${a.k}.${iz}`)

async function kartaKorsat(u: User, b: StolBolimi, id: string, k: Karta, orni: string, natija = ''): Promise<void> {
  const a = k.amallar.map((x) => amalTugmasi(b, id, k.iz, x))
  await korsat(u, {
    matn: `${kursiv(natija)}${k.matn}\n\n${orni}`,
    surat: k.surat,
    tugmalar: [...a.flatMap((_, i) => (i % 2 ? [] : [a.slice(i, i + 2)])), [cb('Keyingisi', `${b.k}:k:${id}`), MENYU], [panelTugmasi('Panelda ochish', k.yol)]],
  })
  await b.korildi?.(id)
}

/** Navbatdagi ariza: eng eskisi birinchi, `keyin` berilsa undan keyingisi. Qaror qabul qilingani navbatdan chiqqan bo‘lsa ham joyi yo‘qolmaydi */
async function navbatKorsat(u: User, b: StolBolimi, keyin?: string, natija = ''): Promise<void> {
  const l = await b.navbat()
  const { kor } = holat(u)
  let i = 0
  if (keyin) {
    const k = l.findIndex((x) => x.id === keyin)
    if (k >= 0) i = k + 1
    else if (kor?.b === b.k && kor.id === keyin) {
      i = l.findIndex((x) => x.at >= kor.at)
      if (i < 0) i = l.length
    }
  }
  for (; i < l.length; i++) {
    const k = await b.karta(l[i].id)
    if (!k) continue // shu orada boshqa xodim ko‘rib chiqqan
    await holatQoy(u, { kor: { b: b.k, ...l[i] } })
    return kartaKorsat(u, b, l[i].id, k, `${i + 1} / ${l.length}`, natija)
  }
  const izoh = b.izoh ? await b.izoh() : ''
  const yana = izoh ? `\n\n${xavfsiz(izoh)}` : ''
  return korsat(
    u,
    l.length
      ? { matn: `${kursiv(natija)}<b>Navbat oxiriga yetdingiz</b>\n${b.t}: ko‘rib chiqilmagan ${l.length} ta.${yana}`, tugmalar: [[cb('Boshidan ko‘rish', b.k)], [MENYU]] }
      : { matn: `${kursiv(natija)}<b>Hammasi ko‘rib chiqildi</b>\n${b.t}: kutayotgan yozuv yo‘q.${yana}`, tugmalar: [[MENYU]] },
  )
}
/** Shu arizaning o‘zi qaytadan chiqadi; navbatdan chiqqan bo‘lsa, keyingisi ochiladi */
async function shuKarta(u: User, b: StolBolimi, id: string, natija = ''): Promise<void> {
  const [k, l] = [await b.karta(id), await b.navbat()]
  const i = l.findIndex((x) => x.id === id)
  if (!k || i < 0) return navbatKorsat(u, b, id, natija || 'Bu yozuv allaqachon ko‘rib chiqilgan.')
  await holatQoy(u, { kor: { b: b.k, ...l[i] } })
  return kartaKorsat(u, b, id, k, `${i + 1} / ${l.length}`, natija)
}

const OZGARDI = 'Ma’lumot shu orada o‘zgargan. Yangi holatini ko‘rib, qaytadan qaror qiling.'
const gap = (s: string) => s.replace(/\.?\s*$/, '.')
async function bajar(u: User, b: StolBolimi, id: string, amal: string, matn: string, nom: string): Promise<string> {
  const r = await b.bajar(id, amal, matn)
  if (r.ok) {
    await navbatKorsat(u, b, id, `${nom}: ${gap(r.message)}`)
    return 'Bajarildi'
  }
  await shuKarta(u, b, id, `Bajarilmadi. ${gap(r.message)}`)
  return 'Bajarilmadi'
}

async function bolimTugmasi(u: User, b: StolBolimi, amal: string, id: string, qosh: string): Promise<string | undefined> {
  if (amal === 'k') return void (await navbatKorsat(u, b, id))
  if (amal === 'o') return void (await shuKarta(u, b, id))
  const k = await b.karta(id)
  if (!k) {
    await navbatKorsat(u, b, id, 'Bu yozuv allaqachon ko‘rib chiqilgan.')
    return 'Allaqachon ko‘rib chiqilgan'
  }
  const ortga = [cb('Ortga', `${b.k}:o:${id}`)]
  if (amal === 'rad') {
    if (!k.amallar.some((a) => a.rad)) return undefined
    return void (await korsat(u, { matn: `<b>${xavfsiz(k.nom)}</b>\n\nRad etish sababini tanlang: u arizachiga yuboriladi.`, surat: k.surat, tugmalar: [...(k.sabablar ?? b.sabablar ?? []).map((t, i) => [cb(t, `${b.k}:rs:${id}:${i}.${k.iz}`)]), [cb('Boshqa sabab yozish', `${b.k}:rm:${id}`)], ortga] }))
  }
  if (amal === 'rs') {
    const [n, iz] = qosh.split('.')
    const sabab = (k.sabablar ?? b.sabablar)?.[Number(n)]
    if (iz !== k.iz) return (await shuKarta(u, b, id, OZGARDI), 'O‘zgargan, qayta ko‘ring')
    return sabab && k.amallar.some((a) => a.rad) ? bajar(u, b, id, 'rad', sabab, k.nom) : undefined
  }
  if (amal === 'rm') {
    await holatQoy(u, { kut: { tur: 'rad', b: b.k, id, iz: k.iz, at: Date.now() } })
    return void (await korsat(u, { matn: `<b>${xavfsiz(k.nom)}</b>\n\nRad etish sababini bitta xabarda yozing. U arizachiga yuboriladi.`, tugmalar: [ortga] }))
  }
  if (amal === 'jv') {
    if (!k.amallar.some((a) => a.javob)) return undefined
    await holatQoy(u, { kut: { tur: 'jv', b: b.k, id, iz: k.iz, at: Date.now() } })
    return void (await korsat(u, { matn: `${k.matn}\n\n<b>Javobingizni bitta xabarda yozing.</b> Yuborishdan oldin uni yana bir marta ko‘rasiz.`, tugmalar: [ortga] }))
  }
  if (amal !== 'sr' && amal !== 'bj') return undefined
  const [nomi, iz] = qosh.split('.')
  const a = k.amallar.find((x) => x.k === nomi && !x.rad && !x.javob)
  // “Tasdiqlash” aynan ko‘rilgan holatga tegishli: ma’lumot shu orada o‘zgargan bo‘lsa, yangi holati ko‘rsatiladi
  if (!a || iz !== k.iz) {
    await shuKarta(u, b, id, OZGARDI)
    return 'O‘zgargan, qayta ko‘ring'
  }
  if (amal === 'sr' && a.sora) return void (await korsat(u, { matn: `<b>${xavfsiz(k.nom)}</b>\n\n${xavfsiz(a.sora)}`, surat: k.surat, tugmalar: [[cb('Ha', `${b.k}:bj:${id}:${a.k}.${iz}`), ...ortga]] }))
  return bajar(u, b, id, a.k, '', k.nom)
}

/** Yozilgan javob ko‘rsatiladi; faqat “Yuborish” bosilganda ketadi */
async function javobniYubor(u: User, b: StolBolimi, id: string): Promise<string | undefined> {
  // bitta amal bilan olinadi: tugma ikki marta bosilsa, javob ikki marta ketmaydi
  const r = await (await drizzle()).execute(sql`UPDATE "users" u SET "tg_stol" = u."tg_stol" - 'kut' FROM (SELECT "id", "tg_stol"->'kut'->>'matn' AS matn, "tg_stol"->'kut'->>'iz' AS iz, ("tg_stol"->'kut'->>'at')::bigint AS at FROM "users" WHERE "id" = ${u.id} FOR UPDATE) e
    WHERE u."id" = e."id" AND u."tg_stol"->'kut'->>'tur' = 'jv' AND u."tg_stol"->'kut'->>'b' = ${b.k} AND u."tg_stol"->'kut'->>'id' = ${id} AND e.matn IS NOT NULL RETURNING e.matn, e.iz, e.at`)
  const { matn, iz, at } = r.rows[0] ?? {}
  if (typeof matn !== 'string') return void (await shuKarta(u, b, id))
  u.tgStol = { ...holat(u), kut: undefined } as never
  const k = await b.karta(id)
  if (!k) return void (await navbatKorsat(u, b, id, 'Bu yozuv allaqachon ko‘rib chiqilgan, javob yuborilmadi.'))
  if (!k.amallar.some((a) => a.javob)) return void (await shuKarta(u, b, id, `${OZGARDI} Javob yuborilmadi.`))
  // javob yozilayotganda yangi xabar kelgan yoki ko‘p vaqt o‘tgan: yangi holat va yozilgan javob qaytadan ko‘rsatiladi
  if (iz !== k.iz || Date.now() - Number(at) > KUTISH) {
    await javobniKorsat(u, b, id, k, matn, true)
    return 'Yangi holatini ko‘ring'
  }
  const j = await b.bajar(id, 'jv', matn)
  if (j.ok) {
    await navbatKorsat(u, b, id, `${k.nom}: ${gap(j.message)}`)
    return 'Bajarildi'
  }
  // yozilgan javob yo‘qolmaydi: u qaytadan ko‘rsatiladi, “Yuborish”ni yana bosish mumkin
  const y = await b.karta(id)
  if (!y?.amallar.some((a) => a.javob)) await shuKarta(u, b, id, `Bajarilmadi. ${gap(j.message)}`)
  else await javobniKorsat(u, b, id, y, matn, y.iz !== k.iz, `Bajarilmadi. ${gap(j.message)}`)
  return 'Bajarilmadi'
}

/* ---------- qidiruv, statistika, sozlamalar ---------- */

const QIDIRUV: Korinish = { matn: '<b>A’zolar va qidiruv</b>\nIsm, telefon raqami, guvohnoma yoki murojaat raqamini yozing.', tugmalar: [[panelTugmasi('A’zolar ro‘yxati', '/boshqaruv/azolar')], [MENYU]] }
/** Topilgan yozuv botning o‘zida ochiladi; tashkilot, yangilik va suhbat kartasi panelda */
const TOPILMA = /\/kiruvchi\/(yetakchilar|azolik|volontyorlik|murojaatlar)\?holat=all&id=(\d{1,9})$/
async function qidirib(u: User, matn: string): Promise<void> {
  const l = (await qidir(matn)).slice(0, 10)
  const t = l.map((x, i) => {
    const m = TOPILMA.exec(x.href)
    return m ? cb(String(i + 1), `q:${m[1][0]}:${m[2]}`) : panelTugmasi(`${i + 1} (panel)`, x.href)
  })
  await korsat(u, {
    matn: `<b>Qidiruv: ${xavfsiz(matn.slice(0, 80))}</b>\n\n${l.length ? `${l.map((x, i) => `${i + 1}. <b>${xavfsiz(x.t.slice(0, 90))}</b>\n${xavfsiz([x.grp, x.izoh].filter(Boolean).join(': ').slice(0, 160))}`).join('\n\n')}\n\nOchish uchun raqamini bosing.` : 'Hech narsa topilmadi. Kamida 3 ta belgi yozing.'}\nYana qidirish uchun yangi so‘z yozing.`,
    tugmalar: [...t.flatMap((_, i) => (i % 5 ? [] : [t.slice(i, i + 5)])), [MENYU]],
  })
}
async function topilma(u: User, tur: string, id: number): Promise<void> {
  const k = await topilmaKartasi(tur, id)
  // keyingi qidiruv so‘zini ham shu yerda yozish mumkin
  await holatQoy(u, { kut: { tur: 'q', at: Date.now() } })
  await korsat(u, k ? { matn: k.matn, surat: k.surat, tugmalar: [[cb('Yana qidirish', 'q'), MENYU], [panelTugmasi('Panelda ochish', k.yol)]] } : { matn: 'Yozuv topilmadi: u o‘chirilgan bo‘lishi mumkin.', tugmalar: [[cb('Yana qidirish', 'q'), MENYU]] })
}

const DAVR: Record<string, [string, () => Promise<string>]> = {
  st: ['Hozirgi holat', () => xodimHisoboti(1)],
  'st:h': ['7 kun', () => xodimHisoboti(7)],
  'st:o': ['30 kun', () => xodimHisoboti(30)],
  'st:a': ['A’zolar', azolarStatistikasi],
  'st:t': ['Saytga tashrif', tashrifStatistikasi],
}
async function statistika(k: string): Promise<Korinish> {
  const t = Object.entries(DAVR).map(([d, [nom]]) => cb(d === k ? `✓ ${nom}` : nom, d))
  return { matn: (await DAVR[k][1]()).slice(0, 4000), tugmalar: [t.slice(0, 3), t.slice(3), [MENYU]] }
}

const ikki = (n: number) => `${String(n).padStart(2, '0')}:00`
function sozlamalar(u: User): Korinish {
  const s = sozlamaOqi(u.tgSozlama)
  const on = u.tgXabar !== false
  const b = (x: boolean) => (x ? '✓ ' : '')
  const bol = xodimBolimlari(u).map((x) => [cb(`${b(s.darhol.includes(x.k))}${x.t}`, `soz:d:${x.k}`)])
  const soat = SOATLAR.map((x) => cb(`${b(s.vaqt.includes(x))}${ikki(x)}`, `soz:v:${x}`))
  return {
    matn: on
      ? `<b>Sozlamalar</b>\n\n<b>Eslatma vaqti:</b> ${s.vaqt.length ? s.vaqt.map(ikki).join(', ') : 'tanlanmagan'}\nShu paytlarda kutayotgan ishlar soni bitta xabarda keladi. Kutayotgan ish bo‘lmasa, xabar yuborilmaydi.\n\n<b>Darhol xabar:</b> ${xodimBolimlari(u).filter((x) => s.darhol.includes(x.k)).map((x) => x.t).join(', ') || 'yo‘q'}\nBelgilangan bo‘limga yangi yozuv tushsa, darhol xabar keladi (08:00–22:00).`
      : '<b>Sozlamalar</b>\n\nShaxsiy xabarlar o‘chirilgan: eslatma ham, darhol xabar ham kelmaydi.',
    tugmalar: [...(on ? [...bol, ...soat.flatMap((_, i) => (i % 4 ? [] : [soat.slice(i, i + 4)]))] : []), [cb(on ? 'Hamma xabarlarni o‘chirish' : 'Xabarlarni yoqish', 'soz:x')], [MENYU]],
  }
}
async function sozlamaTugmasi(u: User, data: string): Promise<string | undefined> {
  const s = sozlamaOqi(u.tgSozlama)
  const [, , tur, q] = data.split(':')
  const d = await drizzle()
  const yoz = async (y: StolSozlama) => {
    u.tgSozlama = y as never
    await d.execute(sql`UPDATE "users" SET "tg_sozlama" = ${JSON.stringify(y)}::jsonb WHERE "id" = ${u.id}`)
  }
  if (tur === 'x') {
    u.tgXabar = u.tgXabar === false
    await d.execute(sql`UPDATE "users" SET "tg_xabar" = ${u.tgXabar} WHERE "id" = ${u.id}`)
  } else if (tur === 'd' && xodimBolimlari(u).some((b) => b.k === q)) await yoz({ ...s, darhol: almashtir(s.darhol, q) })
  else if (tur === 'v' && SOATLAR.includes(Number(q))) await yoz({ ...s, vaqt: almashtir(s.vaqt, Number(q)).sort((a, b) => a - b) })
  await korsat(u, sozlamalar(u))
  return tur ? 'Saqlandi' : undefined
}

/* ---------- kirish nuqtalari ---------- */

/** Ish stolidagi tugma bosildi. Qaytadi: ekran tepasida qisqa ko‘rinadigan javob */
export const stolTugma = (u: User, data: string, msg?: number): Promise<string | undefined> => xodimNomidan(u, () => tugma(u, data, msg))
async function tugma(u: User, data: string, msg?: number): Promise<string | undefined> {
  // eski xabardagi yoki eslatmadagi tugma ham ishlaydi: ish shu xabarda davom etadi, avvalgisi o‘chadi
  const h = holat(u)
  if (msg && h.msg !== msg) {
    await holatQoy(u, { msg, surat: false, ...(h.eslatma === msg ? { eslatma: undefined } : {}) })
    if (h.msg) await tg('deleteMessage', { chat_id: u.tgId, message_id: h.msg }).catch(() => null)
  }
  const yu = /^s:([a-z]{3}):yu:([a-z]?\d{1,9})$/.exec(data)
  const yb = yu && stolBolimi(yu[1])
  if (yu && yb) return xodimBolimlari(u).includes(yb) ? javobniYubor(u, yb, yu[2]) : ADMINGA
  if (holat(u).kut) await holatQoy(u, { kut: undefined })
  if (data === 's:menyu') return void (await korsat(u, await menyu(u)))
  if (data === 's:q') {
    await holatQoy(u, { kut: { tur: 'q', at: Date.now() } })
    return void (await korsat(u, QIDIRUV))
  }
  if (Object.hasOwn(DAVR, data.slice(2))) return void (await korsat(u, await statistika(data.slice(2))))
  const top = /^s:q:([yavm]):(\d{1,9})$/.exec(data)
  if (top) return void (await topilma(u, top[1], Number(top[2])))
  if (data === 's:soz' || data.startsWith('s:soz:')) return sozlamaTugmasi(u, data)
  const m = /^s:([a-z]{3})(?::([a-z]{1,3}):([a-z]?\d{1,9})(?::([\w.]{1,24}))?)?$/.exec(data)
  const b = m && stolBolimi(m[1])
  if (!m || !b) return undefined
  if (!xodimBolimlari(u).includes(b)) return ADMINGA
  if (!m[2]) return void (await navbatKorsat(u, b))
  return bolimTugmasi(u, b, m[2], m[3], m[4] ?? '')
}

/** Xodim yozgan xabar ish stoliga tegishlimi: menyu tugmasi yoki so‘ralgan matn. Tegishli bo‘lsa, xabar suhbatdan olinadi */
export async function stolMatni(chat: TgChat, matn: string, msg: number): Promise<boolean> {
  const u = await stolXodimi(chat.chatId)
  if (!u) return false
  const menyumi = MENYU_BUYRUQ.test(matn)
  const { kut } = holat(u)
  const kutilgan = !menyumi && !!kut && Date.now() - kut.at < KUTISH && !matn.startsWith('/')
  if (!menyumi && !kutilgan) return false
  await tg('deleteMessage', { chat_id: chat.chatId, message_id: msg }).catch(() => null)
  if (menyumi) return (await stolOch(u), true)
  // xato tashqariga chiqmaydi: aks holda Telegram xabarni qayta yuborib, rad sababi yoki javob xodimning o‘z savoli bo‘lib navbatga tushardi
  await xodimNomidan(u, () => kutilganMatn(u, kut!, matn.trim())).catch(async (e) => {
    logError('telegram-stol', e)
    await tg('sendMessage', { chat_id: chat.chatId, text: 'Amal oxiriga yetmagan bo‘lishi mumkin. “Asosiy menyu” tugmasini bosib, holatini tekshiring.' }).catch(() => null)
  })
  return true
}
async function kutilganMatn(u: User, kut: Kut, matn: string): Promise<void> {
  if (kut.tur === 'q') {
    await holatQoy(u, { kut: { ...kut, at: Date.now() } })
    return qidirib(u, matn)
  }
  const b = stolBolimi(kut.b ?? '')
  const id = kut.id ?? ''
  if (!b || !xodimBolimlari(u).includes(b)) return holatQoy(u, { kut: undefined })
  const ortga = [cb('Ortga', `${b.k}:o:${id}`)]
  const yana = (s: string) => korsat(u, { matn: s, tugmalar: [ortga] })
  if (!matn) return yana('Bu yerda faqat matn qabul qilinadi. Fayl yuborish uchun suhbatni panelda oching.')
  if (kut.tur === 'rad') {
    const sabab = matn.replace(/\s+/g, ' ')
    if (sabab.length < 5 || sabab.length > 200) return yana('Sabab 5 belgidan 200 belgigacha bo‘lsin. Qaytadan yozing.')
    await holatQoy(u, { kut: undefined })
    const k = await b.karta(id)
    if (!k) return navbatKorsat(u, b, id, 'Bu yozuv allaqachon ko‘rib chiqilgan.')
    if (kut.iz !== k.iz || !k.amallar.some((a) => a.rad)) return shuKarta(u, b, id, `${OZGARDI} Sabab yuborilmadi.`)
    return void (await bajar(u, b, id, 'rad', sabab, k.nom))
  }
  if (matn.length < (b.k === 'mur' ? 10 : 2) || matn.length > 3000) return yana(`Javob ${b.k === 'mur' ? 10 : 2} belgidan 3000 belgigacha bo‘lsin. Qaytadan yozing.`)
  const k = await b.karta(id)
  if (!k) return navbatKorsat(u, b, id, 'Bu yozuv allaqachon ko‘rib chiqilgan.')
  if (!k.amallar.some((a) => a.javob)) return shuKarta(u, b, id, OZGARDI)
  await javobniKorsat(u, b, id, k, matn, kut.iz !== k.iz)
}
async function javobniKorsat(u: User, b: StolBolimi, id: string, k: Karta, matn: string, yangi: boolean, natija = ''): Promise<void> {
  await holatQoy(u, { kut: { tur: 'jv', b: b.k, id, matn, iz: k.iz, at: Date.now() } })
  const holati = yangi ? `<i>Shu orada yangi xabar keldi yoki ma’lumot o‘zgardi. Hali hech narsa yuborilmadi.</i>\n\n${k.matn}\n\n` : ''
  await korsat(u, { matn: `${kursiv(natija)}${holati}<b>Javobingiz: ${xavfsiz(k.nom)}</b>\n\n${xavfsiz(matn)}\n\n${b.k === 'mur' ? 'Yuborilsa, murojaat yopiladi. ' : ''}Matnni almashtirish uchun yangisini yozing.`, tugmalar: [[cb('Yuborish', `${b.k}:yu:${id}`), cb('Ortga', `${b.k}:o:${id}`)]] })
}

/* ---------- eslatma ---------- */

/** Kutayotgan ishlar soni bitta qisqa xabarda. Avvalgi eslatma o‘chadi: suhbatda faqat oxirgisi turadi */
export async function eslatmaYubor(u: User, n: Awaited<ReturnType<typeof stolSonlari>>): Promise<void> {
  const l = xodimBolimlari(u).filter((b) => n[b.k] > 0)
  if (!l.length) return
  const t = l.map((b) => cb(`${b.t} (${n[b.k]})`, b.k))
  const r = await tg<{ message_id: number }>('sendMessage', { chat_id: u.tgId, text: `Kutayotganlar: ${l.map((b) => `${b.qisqa} ${n[b.k]} ta`).join(', ')}.`, reply_markup: { inline_keyboard: t.map((x) => [x]) } })
  const { eslatma, msg } = holat(u)
  // faqat shu kalit yoziladi: xodim shu lahzada yozayotgan javob qoralamasi o‘chib ketmaydi
  await (await drizzle()).execute(sql`UPDATE "users" SET "tg_stol" = jsonb_set(CASE WHEN jsonb_typeof("tg_stol") = 'object' THEN "tg_stol" ELSE '{}'::jsonb END, '{eslatma}', ${String(r.message_id)}::jsonb) WHERE "id" = ${u.id}`)
  if (eslatma && eslatma !== msg) await tg('deleteMessage', { chat_id: u.tgId, message_id: eslatma }).catch(() => null)
}
