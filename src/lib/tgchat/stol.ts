import 'server-only'

import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'

import { kunOldin } from '@/lib/boshqaruv/vaqt'
import { SURATLAR } from '@/lib/guvohnoma/chizish'
import { toliqNom } from '@/lib/guvohnoma/kengash-nomi'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { radYadro, tasdiqlaYadro } from '@/lib/guvohnoma/rahbar-qaror'
import { logError } from '@/lib/log-error'
import type { Officer, TgChat, User } from '@/payload-types'

import { tg } from './api'
import { panelTugmasi, xodimTop } from './panel'
import { xavfsiz } from './xodim-matn'
import { db, drizzle } from './yozish'

/**
 * Xodimning botdagi ish stoli. Suhbatda bitta xabar turadi va shu xabarning o‘zi almashadi: menyu → bo‘lim → ariza → natija.
 * Yetakchi va koordinatorlar bo‘limi botning ichida ishlaydi, qolganlari hozircha panelning shu bo‘limini ochadi.
 */
type Tugma = { text: string; callback_data: string } | ReturnType<typeof panelTugmasi>
type Holat = { msg?: number; surat?: boolean; kut?: { id: number; at: number } }
type Korinish = { matn: string; tugmalar: Tugma[][]; surat?: Buffer | null }

export const MENYU_MATNI = 'Asosiy menyu'
export const MENYU_BUYRUQ = /^(?:\/menyu(?:@\w+)?|asosiy menyu)\s*$/i
const KUTISH = 15 * 60_000
const fon = (f: () => Promise<unknown>) => void f().catch((e) => logError('telegram-stol', e))
const cb = (text: string, d: string): Tugma => ({ text, callback_data: `s:${d}` })
const MENYU = cb('Menyu', 'menyu')

/** Bot bilan ishlaydigan xodim: panelga bog‘langan administrator yoki operator */
export async function stolXodimi(chatId: string): Promise<User | null> {
  const u = await xodimTop(chatId)
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}
const holat = (u: User): Holat => (u.tgStol && typeof u.tgStol === 'object' && !Array.isArray(u.tgStol) ? (u.tgStol as Holat) : {})
const holatQoy = async (u: User, h: Holat) => {
  u.tgStol = h as never
  await (await drizzle()).execute(sql`UPDATE "users" SET "tg_stol" = ${JSON.stringify(h)}::jsonb WHERE "id" = ${u.id}`)
}

/** Ochiq turgan xabarni almashtiradi. Matnli xabar suratliga aylanmaydi: bunday paytda eskisi o‘chib, o‘rniga yangisi chiqadi */
async function korsat(u: User, k: Korinish, yangidan = false): Promise<void> {
  const h = holat(u)
  const chat_id = u.tgId!
  const reply_markup = { inline_keyboard: k.tugmalar }
  const text = k.matn.slice(0, k.surat ? 1024 : 4000)
  if (h.msg && !yangidan) {
    try {
      if (!k.surat && !h.surat) {
        await tg('editMessageText', { chat_id, message_id: h.msg, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true } })
        return
      }
      if (k.surat && h.surat) {
        const fd = new FormData()
        fd.set('chat_id', chat_id)
        fd.set('message_id', String(h.msg))
        fd.set('media', JSON.stringify({ type: 'photo', media: 'attach://surat', caption: text, parse_mode: 'HTML' }))
        fd.set('reply_markup', JSON.stringify(reply_markup))
        fd.set('surat', new Blob([new Uint8Array(k.surat)], { type: 'image/jpeg' }), 'surat.jpg')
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
    const fd = new FormData()
    fd.set('chat_id', chat_id)
    fd.set('caption', text)
    fd.set('parse_mode', 'HTML')
    fd.set('protect_content', 'true') // arizachining surati boshqaga uzatilmaydi
    fd.set('reply_markup', JSON.stringify(reply_markup))
    fd.set('photo', new Blob([new Uint8Array(k.surat)], { type: 'image/jpeg' }), 'surat.jpg')
    r = await tg('sendPhoto', fd, 60_000)
  } else r = await tg('sendMessage', { chat_id, text, parse_mode: 'HTML', reply_markup, link_preview_options: { is_disabled: true } })
  await holatQoy(u, { ...holat(u), msg: r.message_id, surat: !!k.surat })
  if (h.msg) await tg('deleteMessage', { chat_id, message_id: h.msg }).catch(() => null)
}

type Sonlar = { yet: number; tah: number; bos: number; vol: number; mur: number; suh: number }
async function sonlar(): Promise<Sonlar> {
  const r = await (await drizzle()).execute(sql`SELECT
    (SELECT count(*) FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL)::int AS yet,
    ((SELECT count(*) FROM "memberships" WHERE "status" = 'tekshir') + (SELECT count(*) FROM "leader_requests" WHERE "status" = 'kutmoqda'))::int AS tah,
    (SELECT count(*) FROM "level_requests" WHERE "status" = 'yangi')::int AS bos,
    (SELECT count(*) FROM "volunteers" WHERE "status" = 'yangi')::int AS vol,
    (SELECT count(*) FROM "appeals" WHERE "status" = 'yangi' OR ("status" = 'jarayonda' AND ("ijro" IS NULL OR "ijro" = 'natija' OR ("ijro" = 'yetakchida' AND "ijro_muddat" < ${bugunSana()}))))::int AS mur,
    (SELECT count(*) FROM "tg_chats" WHERE "kut_at" IS NOT NULL AND "closed" IS NOT TRUE)::int AS suh`)
  return r.rows[0] as Sonlar
}

async function menyu(u: User): Promise<Korinish> {
  const n = await sonlar()
  const admin = u.role === 'admin'
  const s = (t: string, x: number) => (x > 0 ? `${t} (${x})` : t)
  const K = '/boshqaruv/kiruvchi'
  const kut = (admin ? n.yet + n.tah + n.bos : 0) + n.vol + n.mur + n.suh
  return {
    matn: `<b>${MENYU_MATNI}</b>\n${kut > 0 ? `Kutayotgan ishlar: ${kut}` : 'Hammasi ko‘rib chiqilgan'}`,
    tugmalar: [
      ...(admin ? [[cb(s('Yetakchi va koordinatorlar', n.yet), 'yet')], [panelTugmasi(s('Guvohnomani tahrirlash', n.tah), `${K}/azolik`)]] : []),
      [...(admin ? [panelTugmasi(s('A’zolik bosqichi', n.bos), `${K}/bosqichlar`)] : []), panelTugmasi(s('Volontyorlik', n.vol), `${K}/volontyorlik`)],
      [panelTugmasi(s('Murojaatlar', n.mur), `${K}/murojaatlar`), panelTugmasi(s('Telegram suhbatlari', n.suh), '/boshqaruv/suhbatlar')],
      [panelTugmasi('A’zolar va qidiruv', '/boshqaruv/azolar'), panelTugmasi('Statistika', '/boshqaruv/statistika')],
      [panelTugmasi('Sozlamalar', '/boshqaruv/hisob'), panelTugmasi('To‘liq panel', '/boshqaruv')],
    ],
  }
}

/** Pastdagi doimiy “Asosiy menyu” tugmasi bir marta qo‘yiladi, keyin menyu xabari yangilanib turadi */
export async function stolOch(u: User): Promise<void> {
  if (!holat(u).msg) await tg('sendMessage', { chat_id: u.tgId, text: 'Ish stolingiz tayyor. Istalgan paytda pastdagi “Asosiy menyu” tugmasini bosing.', reply_markup: { keyboard: [[{ text: MENYU_MATNI }]], resize_keyboard: true, is_persistent: true } })
  await holatQoy(u, { ...holat(u), kut: undefined })
  // menyu doim suhbatning eng pastida turishi uchun qaytadan chiqadi, eskisi o‘chadi
  await korsat(u, await menyu(u), true)
}

/* ---------- Yetakchi va koordinatorlar ---------- */

const RAD = ['Arizadagi ma’lumotlar tasdiqlanmadi', 'Oliy ta’lim tashkiloti yoki bo‘linma noto‘g‘ri ko‘rsatilgan', 'Saylangan sana noto‘g‘ri ko‘rsatilgan', 'Surat talabga mos emas']

/** Navbat: eng eskisi birinchi. `keyin` berilsa, undan keyingisi */
async function navbatdagi(keyin?: number): Promise<{ o: Officer; orni: number; jami: number } | { jami: number }> {
  const r = await (await drizzle()).execute(sql`SELECT "id" FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL ORDER BY "created_at", "id"`)
  const l = r.rows.map((x) => Number(x.id))
  let i = 0
  if (keyin) {
    const k = l.indexOf(keyin)
    if (k >= 0) i = k + 1
    else {
      // qaror qabul qilingan ariza navbatdan chiqqan: undan keyin berilgan birinchisi olinadi
      const q = await (await drizzle()).execute(sql`SELECT "id" FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL AND ("created_at", "id") > (SELECT "created_at", "id" FROM "officers" WHERE "id" = ${keyin}) ORDER BY "created_at", "id" LIMIT 1`)
      i = q.rows[0] ? l.indexOf(Number(q.rows[0].id)) : l.length
    }
  }
  const id = l[i]
  const o = id ? await (await db()).findByID({ collection: 'officers', id, depth: 1, overrideAccess: true, disableErrors: true }) : null
  return o ? { o, orni: i + 1, jami: l.length } : { jami: l.length }
}

/** Kartada ko‘ringan ma’lumotning izi: “Tasdiqlash” aynan ko‘rilgan holatga tegishli bo‘ladi */
const iz = (o: Officer) =>
  createHash('sha256').update(JSON.stringify([o.name, o.post, o.place, o.unit, o.direction, o.appointedAt, o.course, o.major, o.leaderReview, o.leaderNote, o.photo && typeof o.photo === 'object' ? o.photo.id : o.photo])).digest('hex').slice(0, 10)

async function suratOl(o: Officer): Promise<Buffer | null> {
  const f = o.photo && typeof o.photo === 'object' ? o.photo.filename : null
  return f ? readFile(path.join(SURATLAR, path.basename(f))).catch(() => null) : null
}
function kartaMatni(o: Officer, orni: string, natija = ''): string {
  const q = (t: string, v: string | null | undefined) => (v ? `${t}: <b>${xavfsiz(v)}</b>` : '')
  const kun = kunOldin(o.createdAt)
  return [
    ...(natija ? [`<i>${xavfsiz(natija)}</i>`, ''] : []),
    `<b>${xavfsiz(o.name)}</b>`,
    xavfsiz(toliqNom(o)),
    '',
    q(lavozim(o.post).sana, nuqtali(o.appointedAt)),
    q('Amal qilish muddati', nuqtali(vakolatOxiri(o.appointedAt))),
    q('Kursi', o.course),
    q('Ta’lim yo‘nalishi', o.major),
    o.leaderReview ? q('OTT yetakchisining javobi', o.leaderReview === 'ha' ? 'tasdiqladi' : `rad etdi${o.leaderNote ? `, sababi: ${o.leaderNote}` : ''}`) : o.post === 'yetakchi' ? '' : 'Bu OTTda hali guvohnomali yetakchi yo‘q',
    '',
    `${orni}. ${kun > 0 ? `${kun} kundan beri kutmoqda` : 'Bugun kelgan'}`,
  ]
    .filter((x, i, l) => x || (i > 0 && l[i - 1]))
    .join('\n')
}

async function arizaKorsat(u: User, keyin?: number, natija = ''): Promise<void> {
  const n = await navbatdagi(keyin)
  if (!('o' in n)) {
    // oxiriga yetildi: o‘tkazib yuborilganlari bo‘lsa, boshidan ko‘rish mumkin
    const bosh = natija ? `<i>${xavfsiz(natija)}</i>\n\n` : ''
    return korsat(u, n.jami ? { matn: `${bosh}<b>Navbat oxiriga yetdingiz</b>\nKo‘rib chiqilmagan arizalar: ${n.jami}`, tugmalar: [[cb('Boshidan ko‘rish', 'yet')], [MENYU]] } : { matn: `${bosh}<b>Hammasi ko‘rib chiqildi</b>\nYetakchi va koordinatorlar bo‘limida kutayotgan ariza yo‘q.`, tugmalar: [[MENYU]] })
  }
  const { o } = n
  await korsat(u, {
    matn: kartaMatni(o, `${n.orni} / ${n.jami}`, natija),
    surat: await suratOl(o),
    tugmalar: [
      [cb('Tasdiqlash', `yet:ha:${o.id}:${iz(o)}`), cb('Rad etish', `yet:rad:${o.id}`)],
      [cb('Keyingisi', `yet:k:${o.id}`), MENYU],
      [panelTugmasi('Panelda ochish', `/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${o.id}`)],
    ],
  })
}

async function radSorovi(u: User, id: number): Promise<void> {
  const o = await (await db()).findByID({ collection: 'officers', id, depth: 1, overrideAccess: true, disableErrors: true })
  if (!o || o.status !== 'yangi') return arizaKorsat(u, id, 'Bu ariza allaqachon ko‘rib chiqilgan.')
  await korsat(u, {
    matn: `<b>${xavfsiz(o.name)}</b>\n${xavfsiz(toliqNom(o))}\n\nRad etish sababini tanlang: u arizachiga yuboriladi.`,
    surat: await suratOl(o),
    tugmalar: [...RAD.map((t, i) => [cb(t, `yet:rs:${id}:${i}`)]), [cb('Boshqa sabab yozish', `yet:rm:${id}`)], [cb('Ortga', `yet:o:${id}`)]],
  })
}
/** “Ortga”: shu arizaning o‘zi qaytadan chiqadi */
async function shuAriza(u: User, id: number, natija = ''): Promise<void> {
  const r = await (await drizzle()).execute(sql`SELECT "id" FROM "officers" WHERE "status" = 'yangi' AND "cert_no" IS NULL AND ("created_at", "id") < (SELECT "created_at", "id" FROM "officers" WHERE "id" = ${id}) ORDER BY "created_at" DESC, "id" DESC LIMIT 1`)
  return arizaKorsat(u, r.rows[0] ? Number(r.rows[0].id) : undefined, natija)
}

/** Ish stolidagi tugma bosildi. Qaytadi: ekran tepasida qisqa ko‘rinadigan javob */
export async function stolTugma(u: User, data: string, msg?: number): Promise<string | undefined> {
  // eski xabardagi tugma ham ishlaydi: ish shu xabarda davom etadi
  if (msg && holat(u).msg !== msg) await holatQoy(u, { ...holat(u), msg, surat: undefined })
  if (holat(u).kut) await holatQoy(u, { ...holat(u), kut: undefined })
  if (data === 's:menyu') return void (await korsat(u, await menyu(u)))
  if (!data.startsWith('s:yet')) return undefined
  if (u.role !== 'admin') return 'Bu bo‘lim bo‘yicha qarorni faqat administrator qabul qiladi.'
  if (data === 's:yet') return void (await arizaKorsat(u))
  const m = /^s:yet:(ha|rad|k|o|rm|rs):(\d{1,9})(?::([0-9a-f]{1,10}))?$/.exec(data)
  if (!m) return undefined
  const id = Number(m[2])
  if (m[1] === 'k') return void (await arizaKorsat(u, id))
  if (m[1] === 'o') return void (await shuAriza(u, id))
  if (m[1] === 'rad') return void (await radSorovi(u, id))
  if (m[1] === 'rm') {
    await holatQoy(u, { ...holat(u), kut: { id, at: Date.now() } })
    return void (await korsat(u, { matn: 'Rad etish sababini bitta xabarda yozing. U arizachiga yuboriladi.', tugmalar: [[cb('Ortga', `yet:o:${id}`)]] }))
  }
  const o = await (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!o || o.status !== 'yangi') {
    await arizaKorsat(u, id, 'Bu ariza allaqachon ko‘rib chiqilgan.')
    return 'Allaqachon ko‘rib chiqilgan'
  }
  if (m[1] === 'ha') {
    if (m[3] !== iz(o)) {
      await shuAriza(u, id, 'Ariza ma’lumoti o‘zgargan. Yangi holatini ko‘rib, qaytadan qaror qiling.')
      return 'Ariza o‘zgargan, qayta ko‘ring'
    }
    if (!o.photo) return 'Surati yo‘q: uni panelda ko‘rib chiqing'
    const r = await tasdiqlaYadro(u, fon, id, o.appointedAt, vakolatOxiri(o.appointedAt), o.unit ?? '')
    if (!r.ok) {
      await shuArizaXato(u, o, r.message)
      return 'Tasdiqlanmadi'
    }
    await arizaKorsat(u, id, `${o.name}: tasdiqlandi. ${r.message}`)
    return 'Tasdiqlandi'
  }
  return rad(u, o, RAD[Number(m[3])] ?? '')
}
async function shuArizaXato(u: User, o: Officer, xato: string): Promise<void> {
  const n = await navbatdagi()
  const toliq = await (await db()).findByID({ collection: 'officers', id: o.id, depth: 1, overrideAccess: true })
  await korsat(u, {
    matn: kartaMatni(toliq, `Navbatda: ${n.jami}`, `Tasdiqlanmadi: ${xato}`),
    surat: await suratOl(toliq),
    tugmalar: [[cb('Rad etish', `yet:rad:${o.id}`), cb('Keyingisi', `yet:k:${o.id}`)], [panelTugmasi('Panelda ochish', `/boshqaruv/kiruvchi/yetakchilar?holat=all&id=${o.id}`), MENYU]],
  })
}
async function rad(u: User, o: Officer, sabab: string): Promise<string> {
  const r = await radYadro(u, fon, o.id, sabab)
  await arizaKorsat(u, o.id, r.ok ? `${o.name}: rad etildi, sababi yuborildi.` : r.message)
  return r.ok ? 'Rad etildi' : 'Rad etilmadi'
}

/** Xodim yozgan matn ish stoliga tegishlimi: menyu tugmasi yoki so‘ralgan rad sababi. Tegishli bo‘lsa, xabar suhbatdan olinadi */
export async function stolMatni(chat: TgChat, matn: string, msg: number): Promise<boolean> {
  if (!matn) return false
  const menyumi = MENYU_BUYRUQ.test(matn)
  const u = await stolXodimi(chat.chatId)
  if (!u) return false
  const { kut } = holat(u)
  const sabab = kut && Date.now() - kut.at < KUTISH && !matn.startsWith('/') ? matn.replace(/\s+/g, ' ').trim() : ''
  if (!menyumi && !sabab) return false
  await tg('deleteMessage', { chat_id: chat.chatId, message_id: msg }).catch(() => null)
  if (menyumi) return (await stolOch(u), true)
  if (sabab.length < 5 || sabab.length > 200) {
    await korsat(u, { matn: 'Sabab 5 belgidan 200 belgigacha bo‘lsin. Qaytadan yozing.', tugmalar: [[cb('Ortga', `yet:o:${kut!.id}`)]] })
    return true
  }
  await holatQoy(u, { ...holat(u), kut: undefined })
  const o = await (await db()).findByID({ collection: 'officers', id: kut!.id, depth: 0, overrideAccess: true, disableErrors: true })
  if (!o || o.status !== 'yangi' || u.role !== 'admin') await arizaKorsat(u, kut!.id, 'Bu ariza allaqachon ko‘rib chiqilgan.')
  else await rad(u, o, sabab)
  return true
}
