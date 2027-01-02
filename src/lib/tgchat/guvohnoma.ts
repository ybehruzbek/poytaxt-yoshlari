import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { ruscha } from '@/lib/guvohnoma/hujjat'
import { kartaJpeg, storiJpeg } from '@/lib/guvohnoma/chizish'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import type { Hujjat } from '@/lib/guvohnoma/hujjat'
import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { logError } from '@/lib/log-error'
import { getSocials } from '@/lib/socials-server'

import { botYoqilgan, tg } from './api'
import { BLOK_ESLATMA, BLOK_QOIDA } from './blok-matn'
import { bosqichXabari } from './bosqich'
import { navbatdanYubor } from './navbat'
import { storiBelgisi, storiIzohi, TARMOQ_XABARI, tarmoqTugmalari } from './stori'
import { db, faylYubor, type Tugma } from './yozish'

/** Botni ruscha ishlatadigan odamga guvohnomaning ruscha-inglizcha ko‘rinishi boradi */
const tilida = async (h: Hujjat): Promise<Hujjat> => (h.m.tgChat && typeof h.m.tgChat === 'object' && h.m.tgChat.til === 'ru' ? ruscha(h) : h)

const SITE = (process.env.NEXT_PUBLIC_SERVER_URL || 'http://localhost:3000').replace(/\/$/, '')

type Tur = Hujjat['tur']
const TOPLAM = { azo: 'memberships', volontyor: 'volunteers', rahbar: 'officers' } as const
async function hujjatOl(id: number, tur: Tur): Promise<Hujjat> {
  return { tur, m: await (await db()).findByID({ collection: TOPLAM[tur], id, depth: 1, overrideAccess: true }) } as Hujjat
}
/** Yuborilayotganlar: kalit → oxirgi yuborish tartibi. Shu guvohnoma qayta yuborilsa, eskisining navbatdagi stori rasmi chizilmaydi */
const ketmoqda = new Map<string, number>()
let tartib = 0
/** Chizilgan fayl Telegramga ketguncha xotirada turadi: bir vaqtda faqat shuncha odamga yuboriladi */
function darvoza(n: number) {
  const kut: (() => void)[] = []
  let band = 0
  return async <T>(f: () => Promise<T>): Promise<T> => {
    if (band >= n) await new Promise<void>((r) => kut.push(r))
    else band++
    try {
      return await f()
    } finally {
      const k = kut.shift()
      if (k) k()
      else band--
    }
  }
}
const kartalar = darvoza(8)
const ogirlar = darvoza(3)
/** Karta ostidagi tugmalar: chop etish uchun PDF; suratsiz a’zo va koordinatorga surat qo‘shish sahifasi */
export const kartaTugmalari = (h: Hujjat): Tugma[] => [
  { text: 'Chop etish uchun PDF', callback_data: `g:p:${h.tur}` },
  ...(!h.m.photo && (h.tur === 'azo' || (h.tur === 'rahbar' && YETAKCHI_KORADI.includes(h.m.post))) ? [{ text: 'Suratimni qo‘shish', url: `${SITE}/uz/kabinet/malumotlarim` }] : []),
]
export const yuborilmoqda = (tur: Tur, id: number) => ketmoqda.has(`${tur}:${id}`)

/**
 * Guvohnomani egasining Telegramiga yuboradi: rasm va shaxsiy havola, stori rasmi; yangi a’zoga ijtimoiy tarmoqlar ham.
 * Chop etiladigan PDF’lar karta ostidagi tugma bosilganda yuboriladi (guvohnoma-sora.ts): ular og‘ir va ko‘pchilikka kerak emas.
 * Avval hammaga kartaning o‘zi boradi, stori navbat bo‘shaganda chiziladi. Xato bo‘lsa, ariza buzilmaydi.
 * `bor` — oldin yetib borgan fayllar: uzilib qolgan yuborish shu joydan davom etadi (yetkazish.ts).
 */
export async function guvohnomaYubor(id: number, kirish: string, tur: Tur = 'azo', yangiAzo = false, bor: readonly string[] = []): Promise<boolean> {
  if (!botYoqilgan()) return false
  const kalit = `${tur}:${id}`
  const men = ++tartib
  ketmoqda.set(kalit, men)
  try {
    let h = await tilida(await hujjatOl(id, tur))
    const raqam = h.m.certNo
    const chat = h.m.tgChat && typeof h.m.tgChat === 'object' ? h.m.tgChat : null
    // bekor qilingan guvohnoma saytdagi kabi botdan ham berilmaydi
    if (!chat || chat.blocked || !raqam || guvohnomaHolati(h.m, bugunSana()) === 'bekor') return false
    // qoida guvohnoma bilan birga aytiladi: blok.ts faqat shu gap aytilgan odamning guvohnomasini bekor qiladi. Qayta ogohlantirilayotgan odamga kuchlirog‘i `kirish`da bor
    const ogoh = tur === 'azo' && yangiAzo && !kirish.includes(BLOK_ESLATMA) ? `\n\n${BLOK_QOIDA}` : ''
    const nom = { rasm: `guvohnoma-${raqam}.jpg`, stori: `stories-${raqam}.jpg` }
    const kerak = (n: string) => !bor.includes(n)
    // navbat kutilganda guvohnoma bekor qilingan, almashgan yoki qayta yuborilgan bo‘lishi mumkin: eski nusxa ketmaydi
    const eskirdi = async () => {
      if (ketmoqda.get(kalit) !== men) return true
      h = await tilida(await hujjatOl(id, tur))
      const c = h.m.tgChat && typeof h.m.tgChat === 'object' ? h.m.tgChat : null
      return h.m.certNo !== raqam || c?.id !== chat.id || !!c.blocked || guvohnomaHolati(h.m, bugunSana()) === 'bekor'
    }
    if (kerak(nom.rasm))
      await kartalar(async () => faylYubor(
        chat,
        { data: await navbatda(() => kartaJpeg(h), 'karta'), nom: nom.rasm, tur: 'image/jpeg', rasm: true, tugmalar: kartaTugmalari(h) },
        `${kirish}\n\nGuvohnoma raqami: ${raqam}\nGuvohnoma sahifangiz: ${SITE}/uz/guvohnoma/${h.m.certToken}\n\nHavola shaxsiy, uni boshqalarga bermang.${ogoh}`,
      ))
    const toliq = await ogirlar(async () => {
      if (kerak(nom.stori)) {
        const stori = await navbatda(async () => ((await eskirdi()) ? null : storiJpeg(h)))
        if (!stori) return false
        const izoh = storiIzohi(tur)
        await faylYubor(chat, { data: stori, nom: nom.stori, tur: 'image/jpeg', belgi: storiBelgisi(izoh) }, izoh)
      }
      return true
    })
    if (!toliq) return true
    if (yangiAzo) {
      const tugmalar = tarmoqTugmalari(await getSocials())
      if (tugmalar.length) await xabarBer(chat.id, TARMOQ_XABARI, tugmalar)
      await bosqichXabari(chat)
    }
    return true
  } catch (e) {
    logError('telegram-guvohnoma', e)
    return false
  } finally {
    if (ketmoqda.get(kalit) === men) ketmoqda.delete(kalit)
  }
}

/** Ariza yoki murojaat egasiga qisqa xabar (masalan, murojaat qabul qilindi). Navbat orqali boradi: server qayta ishga tushsa ham yo‘qolmaydi */
export async function xabarBer(chatId: number, matn: string, tugmalar: Tugma[] = []): Promise<void> {
  if (!botYoqilgan()) return
  try {
    await navbatdanYubor(chatId, matn, tugmalar)
  } catch (e) {
    logError('telegram-xabar', e)
  }
}

const BEKOR_RASM = path.join(process.cwd(), 'src/lib/guvohnoma/shablon/bekor.jpg')
/**
 * Bekor qilingan guvohnoma egasining suhbatidan olib tashlanadi: karta, PDF’lar va stori rasmi. Telegram 48 soatdan eski
 * xabarni o‘chirishga ruxsat bermaydi — uning o‘rniga “Guvohnoma bekor qilingan” rasmi qo‘yiladi. Ma’lumoti to‘g‘rilanganda
 * (“yangilandi”) raqam amalda qoladi: eski nusxaning izohiga yangisi yuborilgani yoziladi.
 */
export async function guvohnomaOchir(chatId: number, raqam: string, sabab: 'bekor' | 'yangilandi' | 'rahbar' = 'bekor'): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const payload = await db()
    const chat = await payload.findByID({ collection: 'tg-chats', id: chatId, depth: 0, overrideAccess: true })
    const nomlar = [`guvohnoma-${raqam}.jpg`, `guvohnoma-${raqam}.pdf`, `guvohnoma-${raqam}-A4.pdf`, `stories-${raqam}.jpg`, `guvohnoma-${raqam}-RU.jpg`, `guvohnoma-${raqam}-RU.pdf`, `guvohnoma-${raqam}-RU-A4.pdf`]
    const r = await payload.find({ collection: 'tg-messages', where: { and: [{ chat: { equals: chatId } }, { dir: { equals: 'out' } }, { fileName: { in: nomlar } }] }, limit: 0, depth: 0, pagination: false, overrideAccess: true })
    for (const x of r.docs) {
      const mid = Number(x.key?.split(':').at(-1))
      if (!mid) continue
      const ochdi = await tg('deleteMessage', { chat_id: chat.chatId, message_id: mid }).then(() => true, () => false)
      if (!ochdi && sabab !== 'bekor') {
        await tg('editMessageCaption', { chat_id: chat.chatId, message_id: mid, caption: sabab === 'rahbar' ? 'Eski nusxa. Tuzilma rahbari almashgan.' : 'Eski nusxa. Ma’lumotlar to‘g‘rilangan, yangi guvohnoma quyida yuborilgan.' }).catch(() => null)
        continue
      }
      if (!ochdi) {
        const fd = new FormData()
        fd.set('chat_id', chat.chatId)
        fd.set('message_id', String(mid))
        fd.set('media', JSON.stringify({ type: x.fileKind === 'rasm' ? 'photo' : 'document', media: 'attach://bekor', caption: `${raqam}-raqamli guvohnoma bekor qilingan.` }))
        fd.set('bekor', new Blob([new Uint8Array(await readFile(BEKOR_RASM))], { type: 'image/jpeg' }), 'bekor-qilingan.jpg')
        // odam xabarni o‘zi o‘chirgan bo‘lishi mumkin: qolganlari davom etadi
        if (!(await tg('editMessageMedia', fd).then(() => true, () => false))) continue
      }
      await payload.update({ collection: 'tg-messages', id: x.id, data: { fileId: null, fileName: null, fileKind: null, text: sabab === 'bekor' ? `${raqam}-raqamli guvohnoma bekor qilingani uchun suhbatdan olib tashlandi.` : `${raqam}-raqamli guvohnomaning eski nusxasi suhbatdan olib tashlandi.` }, overrideAccess: true })
    }
  } catch (e) {
    logError('telegram-guvohnoma', e)
  }
}
