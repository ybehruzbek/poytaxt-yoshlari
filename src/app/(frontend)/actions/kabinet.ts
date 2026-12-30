'use server'

import { createHash, randomBytes } from 'node:crypto'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { after } from 'next/server'

import { APPEAL_FILE_MAX, APPEAL_FILE_TYPES } from '@/collections/Appeals'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { parolTogri, parolXatosi, parolXesh } from '@/lib/guvohnoma/kabinet-parol'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { yangiToken } from '@/lib/guvohnoma/raqam'
import { yetakchiByChat } from '@/lib/guvohnoma/rahbar'
import { hammaSessiyaYop, sessiyaOch, sessiyaUnut, sessiyaYop } from '@/lib/guvohnoma/yetakchi-sessiya'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { raqamOl } from '@/lib/guvohnoma/lavozim'
import { kabinetBormi, kabinetMalumot, raqamEgasi } from '@/lib/kabinet/malumot'
import { kabinetChat, kabinetOch, kabinetYop, urinishBor, urinishTozala, versiyaOshir, yangiKirgan } from '@/lib/kabinet/sessiya'
import { havolaTozala, isYutuqTuri, KORINISH, oyTogri, TIL_DARAJASI, TILLAR, YUTUQ_MAX, type YutuqTuri } from '@/lib/kabinet/yutuq-turi'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { initTekshir } from '@/lib/tgchat/panel'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { db } from '@/lib/tgchat/yozish'

type R = { ok: boolean; message: string }
const KOP: R = { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
const SORAV: R = { ok: false, message: 'Noto‘g‘ri so‘rov.' }
const KIRISH_XATO: R = { ok: false, message: 'Kirib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
const QAYTA: R = { ok: false, message: 'Kabinetga qayta kiring.' }
const yangiPub = () => randomBytes(18).toString('base64url')
const ip = async () => clientIp(await headers())

/** Botdagi tugma kimning kabinetini ochishi, kalit ishlatilmaydi: birovning tugmasini bosgan odam begona kabinetga bilmay kirib qolmasin */
export async function kabinetKim(token: string): Promise<R> {
  if (typeof token !== 'string') return SORAV
  if (rateLimited(await ip(), 'telegram')) return KOP
  try {
    const t = await tasdiqlangan(token)
    if (!t || !(await kabinetBormi(t.chat.id))) return { ok: false, message: 'Kirish tugmasining muddati tugagan yoki u ishlatilgan. Botda /kabinet buyrug‘ini qaytadan yuboring.' }
    return { ok: true, message: [t.chat.name, t.chat.username && `@${t.chat.username}`].filter(Boolean).join(', ') || 'Telegram hisobi' }
  } catch (e) {
    logError('kabinet-kirish', e)
    return KIRISH_XATO
  }
}

/** Telegram orqali kirish: saytda tasdiqlangan kod yoki botdagi “Kabinetga kirish” tugmasi. Ikkalasi ham bir marta ishlaydi */
export async function kabinetKirish(token: string): Promise<R> {
  if (typeof token !== 'string') return SORAV
  if (rateLimited(await ip(), 'telegram')) return KOP
  try {
    const t = await tasdiqlangan(token)
    if (!t) return { ok: false, message: 'Kirish tugmasining muddati tugagan yoki u ishlatilgan. Qaytadan boshlang.' }
    if (!(await kabinetBormi(t.chat.id))) return { ok: false, message: 'Bu Telegram hisobi bilan hali ariza berilmagan. Avval a’zo yoki volontyor bo‘ling.' }
    if (!(await t.ishlat())) return { ok: false, message: 'Kirish tugmasi ishlatilgan. Qaytadan boshlang.' }
    await kabinetOch(t.chat.id)
    return { ok: true, message: 'Kabinetingiz ochilmoqda…' }
  } catch (e) {
    logError('kabinet-kirish', e)
    return KIRISH_XATO
  }
}

/** Botdagi “Kabinet” tugmasi: sayt Telegram ichida ochiladi, imzosi tekshiriladi. Parol ham, kod ham so‘ralmaydi */
export async function kabinetTelegram(init: string): Promise<R> {
  if (typeof init !== 'string') return SORAV
  if (rateLimited(await ip(), 'telegram')) return KOP
  try {
    const tgId = await initTekshir(init)
    if (!tgId) return { ok: false, message: 'Kirish muddati tugagan. Oynani yoping va botdagi “Kabinet” tugmasini qayta bosing.' }
    const c = (await (await db()).find({ collection: 'tg-chats', where: { chatId: { equals: tgId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    // telefonda boshqa Telegram hisobi ochilgan bo‘lsa, avvalgi hisobning kabineti ko‘rinib qolmaydi
    if (!c || !(await kabinetBormi(c.id))) {
      await kabinetYop()
      await sessiyaUnut()
      return { ok: false, message: 'Bu Telegram hisobi bilan hali ariza berilmagan. Avval a’zo bo‘ling: botda “A’zo bo‘lish” tugmasini bosing.' }
    }
    await kabinetOch(c.id)
    const y = await yetakchiByChat(c.id)
    if (!y) await sessiyaUnut()
    else await sessiyaOch(y) // yetakchi o‘z kabinetiga qayta kirmasdan o‘tadi
    return { ok: true, message: '' }
  } catch (e) {
    logError('kabinet-telegram', e)
    return KIRISH_XATO
  }
}

/** Guvohnoma raqami va odam o‘zi qo‘ygan parol bilan kirish */
export async function kabinetParol(login: string, parol: string): Promise<R> {
  if (typeof login !== 'string' || typeof parol !== 'string' || parol.length > 60) return SORAV
  const raqam = raqamOl(login)
  if (rateLimited(await ip(), 'kabinet')) return KOP
  const XATO: R = { ok: false, message: 'Guvohnoma raqami yoki parol noto‘g‘ri. Parol qo‘ymagan yoki ko‘p marta xato yozgan bo‘lsangiz, Telegram orqali kiring.' }
  if (!raqam) return XATO
  if (rateLimited(`${raqam}|${await ip()}`, 'kabinet-hisob')) return KOP
  try {
    const id = await raqamEgasi(raqam)
    if (id && !(await urinishBor(id))) return XATO
    const c = id ? await (await db()).findByID({ collection: 'tg-chats', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    const togri = await parolTogri(parol, c?.kabinetHash)
    if (!c || !togri) return XATO
    await urinishTozala(c.id)
    await kabinetOch(c.id)
    return { ok: true, message: 'Kabinetingiz ochilmoqda…' }
  } catch (e) {
    logError('kabinet-kirish', e)
    return KIRISH_XATO
  }
}

/** Parol qo‘yish yoki almashtirish: boshqa qurilmalardagi sessiyalar yopiladi, shu qurilmada kabinet ochiq qoladi */
export async function kabinetParolQoy(yangi: string, joriy: string): Promise<R> {
  if (typeof yangi !== 'string' || typeof joriy !== 'string' || yangi.length > 200 || joriy.length > 60) return SORAV
  if (rateLimited(await ip(), 'kabinet')) return KOP
  try {
    const c = await kabinetChat()
    if (!c) return QAYTA
    // ochiq qolgan qurilmadan parol qo‘yib olinmasin: joriy parol yoki oxirgi 10 daqiqada kirilgan bo‘lishi kerak
    if (!(await yangiKirgan())) {
      if (!c.kabinetHash) return { ok: false, message: 'Xavfsizlik uchun kabinetdan chiqib, Telegram orqali qayta kiring va parolni darhol qo‘ying.' }
      if (!(await urinishBor(c.id))) return { ok: false, message: 'Xato urinishlar ko‘p. Kabinetdan chiqib, Telegram orqali qayta kiring.' }
      if (!(await parolTogri(joriy, c.kabinetHash))) return { ok: false, message: 'Joriy parol noto‘g‘ri. Unutgan bo‘lsangiz, chiqib, Telegram orqali qayta kiring.' }
      await urinishTozala(c.id)
    }
    const m = await kabinetMalumot(c)
    const xato = parolXatosi(yangi.trim(), [m.azo?.certNo ?? '', m.vol?.certNo ?? '', m.rahbar?.certNo ?? '', c.phone ?? '', c.username ?? ''])
    if (xato) return { ok: false, message: xato }
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { kabinetHash: await parolXesh(yangi.trim()) }, overrideAccess: true })
    await kabinetOch(c.id)
    after(() => xabarBer(c.id, 'Shaxsiy kabinetingiz paroli o‘zgartirildi. Buni Siz qilmagan bo‘lsangiz, darhol shu yerga yozing.'))
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: 'Parol saqlandi. Endi guvohnoma raqamingiz va shu parol bilan ham kira olasiz.' }
  } catch (e) {
    logError('kabinet-parol', e)
    return { ok: false, message: 'Parolni saqlab bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Guvohnomalarning shaxsiy havolasi almashadi: eski havolani bilgan odam endi ularni ocha olmaydi. Raqam va QR kod o‘zgarmaydi */
export async function kabinetHavola(): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'yutuq')) return KOP
  if (!(await yangiKirgan())) return { ok: false, message: 'Xavfsizlik uchun kabinetdan chiqib, qayta kiring va havolani darhol almashtiring.' }
  try {
    const p = await db()
    await birmaBir(async () => {
      for (const collection of ['memberships', 'volunteers', 'officers'] as const)
        for (const m of (await p.find({ collection, where: { and: [{ tgChat: { equals: c.id } }, { certToken: { exists: true } }] }, limit: 50, depth: 0, pagination: false, overrideAccess: true })).docs) await p.update({ collection, id: m.id, data: { certToken: yangiToken() }, overrideAccess: true })
    })
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: 'Havolalar almashtirildi. Eski havolalar endi ochilmaydi, guvohnomalaringiz kabinetda turibdi.' }
  } catch (e) {
    logError('kabinet-havola', e)
    return { ok: false, message: 'Almashtirib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** Chiqish: shu qurilmadan yoki hamma qurilmalardan */
export async function kabinetChiqish(hamma = false): Promise<void> {
  if (hamma === true) {
    const c = await kabinetChat()
    if (c) {
      await versiyaOshir(c.id)
      await hammaSessiyaYop(c.id) // yetakchi kabineti ham hamma qurilmada
    }
  }
  await kabinetYop()
  // Telegram ichida yetakchi kabineti ham birga ochiladi: chiqishda u ham yopiladi
  await (hamma === true ? sessiyaYop() : sessiyaUnut())
}

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim() : '')
const FAYL = /\.(pdf|jpe?g|png|webp)$/i
const TURLAR = APPEAL_FILE_TYPES.filter((t) => t === 'application/pdf' || t.startsWith('image/'))

type Asos = { title: string; year: number; level?: string; from?: string; to?: string }
/** Shaklni turiga qarab o‘qish: til — til va daraja, tajriba — vazifa, tashkilot va muddat, qolgani — nom va yil */
function asosOqi(fd: FormData, kind: YutuqTuri): Asos | string {
  const ol = (k: string) => str(fd.get(k)).replace(/\s+/g, ' ')
  const buYil = Number(bugunSana().slice(0, 4))
  if (kind === 'til') {
    const [til, level, sert] = [ol('til'), ol('level'), ol('sert')]
    if (!TILLAR.some((t) => t === til) || !TIL_DARAJASI.some((d) => d === level)) return 'Til va darajasini tanlang.'
    if (sert.length > 60) return 'Sertifikat nomi 60 belgidan oshmasin.'
    return { title: `${til}, ${level === 'Ona tili' ? 'ona tili' : level}${sert ? ` (${sert})` : ''}`, year: buYil, level }
  }
  const title = ol('title')
  if (kind === 'tajriba') {
    const [org, from, to] = [ol('org'), ol('from'), ol('to')]
    if (title.length < 3 || title.length > 100) return 'Vazifangizni 3–100 belgi bilan yozing.'
    if (org.length < 2 || org.length > 120) return 'Tashkilot nomini 2–120 belgi bilan yozing.'
    const shuOy = bugunSana().slice(0, 7)
    if (!oyTogri(from) || from > shuOy) return 'Boshlangan oyni tanlang.'
    if (to && (!oyTogri(to) || to < from || to > shuOy)) return 'Tugagan oy boshlangan oydan keyin va bugundan oldin bo‘lsin.'
    return { title: `${title}, ${org}`, year: Number(from.slice(0, 4)), from, to: to || undefined }
  }
  if (kind === 'konikma') return title.length < 2 || title.length > 80 ? 'Ko‘nikma nomini 2–80 belgi bilan yozing.' : { title, year: buYil }
  const year = Number(ol('year'))
  if (title.length < 5 || title.length > 160) return 'Yutuq nomini 5–160 belgi bilan yozing.'
  return !Number.isInteger(year) || year < 2000 || year > buYil ? 'Yilni tanlang.' : { title, year }
}

/** Yutuq qo‘shish: hujjat yoki havola berilsa, Kengash tekshiradi; dalilsizi “O‘zi kiritgan” deb turadi */
export async function yutuqQosh(fd: FormData): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'yutuq')) return KOP
  const kind = str(fd.get('kind'))
  if (!isYutuqTuri(kind)) return { ok: false, message: 'Turini tanlang.' }
  const a = asosOqi(fd, kind)
  if (typeof a === 'string') return { ok: false, message: a }
  const text = str(fd.get('text'))
  const havola = str(fd.get('link'))
  const link = havola ? havolaTozala(havola) : undefined
  const f = fd.get('file')
  const fayl = f instanceof File && f.size ? f : null
  if (text.length > 600) return { ok: false, message: 'Izoh 600 belgidan oshmasin.' }
  if (link === null) return { ok: false, message: 'Havolani to‘liq yozing, masalan: https://example.uz/maqola' }
  if (fayl && fayl.size > APPEAL_FILE_MAX) return { ok: false, message: 'Fayl hajmi 10 MB dan oshmasin.' }
  if (fayl && (!TURLAR.includes(fayl.type) || !FAYL.test(fayl.name))) return { ok: false, message: 'Hujjatni PDF, JPG, PNG yoki WEBP shaklida biriktiring.' }
  let file: number | undefined
  const p = await db()
  try {
    const xom = fayl ? Buffer.from(await fayl.arrayBuffer()) : null
    const fileHash = xom ? createHash('sha256').update(xom).digest('hex') : undefined
    const r = await birmaBir(async (): Promise<R> => {
      const o = { collection: 'achievements', overrideAccess: true } as const
      if ((await p.count({ ...o, where: { chat: { equals: c.id } } })).totalDocs >= YUTUQ_MAX) return { ok: false, message: `Ko‘pi bilan ${YUTUQ_MAX} ta ma’lumot kiritish mumkin.` }
      if (fileHash && (await p.count({ ...o, where: { and: [{ chat: { equals: c.id } }, { fileHash: { equals: fileHash } }] } })).totalDocs) return { ok: false, message: 'Bu hujjatni avval biriktirgansiz.' }
      if (fayl && xom) file = (await p.create({ collection: 'appeal-files', data: {}, file: { data: xom, mimetype: fayl.type, name: fayl.name.slice(-120), size: fayl.size }, overrideAccess: true })).id
      const { ism } = await kabinetMalumot(c)
      await p.create({ ...o, data: { ...a, status: fayl || link ? 'yangi' : 'ozi', name: ism, kind, title: toJoriyAlifbo(a.title), text: text ? toJoriyAlifbo(text) : undefined, link, file, fileHash, chat: c.id } })
      return { ok: true, message: fayl || link ? 'Saqlandi. Kengash dalilni tekshirgach, natijasi Telegramingizga keladi.' : 'Saqlandi.' }
    })
    revalidatePath('/uz/kabinet', 'layout')
    return r
  } catch (e) {
    logError('yutuq', e)
    if (file) await p.delete({ collection: 'appeal-files', id: file, overrideAccess: true }).catch(() => null)
    if ((e as Error)?.name === 'ValidationError') return { ok: false, message: 'Fayl shikastlangan yoki turi mos emas. Boshqa fayl biriktiring.' }
    return { ok: false, message: 'Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** O‘z yutug‘ini o‘chirish: hujjati ham o‘chadi */
export async function yutuqOchir(id: number): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (!Number.isSafeInteger(id) || id < 1) return SORAV
  try {
    const p = await db()
    const y = await p.findByID({ collection: 'achievements', id, depth: 0, overrideAccess: true, disableErrors: true })
    if (!y || y.chat !== c.id) return { ok: false, message: 'Yutuq topilmadi.' }
    await p.delete({ collection: 'achievements', id, overrideAccess: true })
    if (typeof y.file === 'number') await p.delete({ collection: 'appeal-files', id: y.file, overrideAccess: true }).catch((e) => logError('yutuq', e))
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: 'Yutuq o‘chirildi.' }
  } catch (e) {
    logError('yutuq', e)
    return { ok: false, message: 'O‘chirib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** QR orqali ochiladigan sahifa: yoqish, o‘chirish va nima ko‘rinishini tanlash. Birinchi yoqilganda havola yaratiladi */
export async function pubSaqla(on: boolean, kor: string[]): Promise<R> {
  if (typeof on !== 'boolean' || !Array.isArray(kor) || kor.length > 20) return SORAV
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'yutuq')) return KOP
  try {
    const { amal } = await kabinetMalumot(c)
    if (on && !amal.azo && !amal.vol && !amal.rahbar) return { ok: false, message: 'Bu sahifa amaldagi guvohnoma bilan ochiladi.' }
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { pubOn: on, pubKor: KORINISH.filter((k) => kor.includes(k.v)).map((k) => k.v).join(','), ...(on && !c.pubToken ? { pubToken: yangiPub() } : {}) }, overrideAccess: true })
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: on ? 'Saqlandi. Sahifangiz havola va QR kod orqali ochiladi.' : 'Sahifa yopildi. Havola va QR kod endi ochilmaydi.' }
  } catch (e) {
    logError('kabinet-pub', e)
    return { ok: false, message: 'Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** Yangi havola: eski havola va QR kod shu zahoti ishlamay qoladi */
export async function pubYangila(): Promise<R> {
  const c = await kabinetChat()
  if (!c) return QAYTA
  if (rateLimited(String(c.id), 'yutuq')) return KOP
  try {
    await (await db()).update({ collection: 'tg-chats', id: c.id, data: { pubToken: yangiPub() }, overrideAccess: true })
    revalidatePath('/uz/kabinet', 'layout')
    return { ok: true, message: 'Havola almashtirildi. Eski havola va QR kod endi ochilmaydi.' }
  } catch (e) {
    logError('kabinet-pub', e)
    return { ok: false, message: 'Almashtirib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
