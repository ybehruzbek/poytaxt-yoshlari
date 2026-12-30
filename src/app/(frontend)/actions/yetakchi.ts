'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'

import { parolYoz, urinishBormi, urinishTozala } from '@/lib/guvohnoma/kabinet'
import { parolTogri, parolXatosi } from '@/lib/guvohnoma/kabinet-parol'
import { raqamOl } from '@/lib/guvohnoma/lavozim'
import { amaldagi, muallifByChat, yetakchiByChat, yetakchiById, yetakchiByLogin } from '@/lib/guvohnoma/rahbar'
import { sessiyaEgasi, sessiyaOch, sessiyaYangi, sessiyaUnut, sessiyaYetakchisi, sessiyaYop } from '@/lib/guvohnoma/yetakchi-sessiya'
import { kabinetChat, kabinetOch, kabinetYop, versiyaOshir } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { initTekshir } from '@/lib/tgchat/panel'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { db } from '@/lib/tgchat/yozish'

/** Yetakchi sahifasiga kirish: Telegram hisobi tasdiqlangan, unga amaldagi yetakchi guvohnomasi bog‘langan bo‘lishi kerak */
export async function yetakchiKirish(tgToken: string): Promise<{ ok: boolean; message: string }> {
  if (typeof tgToken !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'telegram')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  try {
    const t = await tasdiqlangan(tgToken)
    if (!t || !(await t.ishlat())) return { ok: false, message: 'Tasdiqlash muddati tugagan. Iltimos, qaytadan boshlang.' }
    const m = (await yetakchiByChat(t.chat.id)) ?? (await muallifByChat(t.chat.id))
    if (!m) return { ok: false, message: 'Bu Telegram hisobiga yoshlar yetakchisining amaldagi guvohnomasi bog‘lanmagan. Ariza topshirgan Telegram hisobingizdan kiring.' }
    await sessiyaOch(m)
    return { ok: true, message: 'Sahifangiz ochilmoqda…' }
  } catch (e) {
    logError('yetakchi-kirish', e)
    return { ok: false, message: 'Kirib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Botdagi “Kabinet” tugmasi: Telegram imzosi tekshiriladi, shu hisobga bog‘langan amaldagi yetakchi parolsiz kiradi */
export async function yetakchiTelegram(init: string): Promise<{ ok: boolean; message: string }> {
  if (typeof init !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'telegram')) return { ok: false, message: 'Urinishlar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
  try {
    const tgId = await initTekshir(init)
    if (!tgId) return { ok: false, message: 'Kirish muddati tugagan. Oynani yoping va botdagi “Kabinet” tugmasini qayta bosing.' }
    const c = (await (await db()).find({ collection: 'tg-chats', where: { chatId: { equals: tgId } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    const m = c && ((await yetakchiByChat(c.id)) ?? (await muallifByChat(c.id)))
    if (!m) {
      // shu telefonda oldin boshqa hisobning kabineti ochilgan bo‘lsa, ko‘rinib qolmaydi
      await sessiyaUnut()
      const k = await kabinetChat()
      if (k && k.id !== c?.id) await kabinetYop()
      return { ok: false, message: 'Bu Telegram hisobida kabinetga kirish huquqi yo‘q: u amaldagi yetakchi yoki muallifga ochiladi.' }
    }
    await sessiyaOch(m)
    await kabinetOch(c.id) // shaxsiy kabinetiga ham shu yerdan, qayta kirmasdan o‘tadi
    return { ok: true, message: '' }
  } catch (e) {
    logError('yetakchi-telegram', e)
    return { ok: false, message: 'Kirib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Login (guvohnoma raqami) va parol bilan kirish */
export async function yetakchiParol(login: string, parol: string): Promise<{ ok: boolean; message: string }> {
  if (typeof login !== 'string' || typeof parol !== 'string' || parol.length > 60) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const raqam = raqamOl(login)
  const KOP = { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. 10 daqiqadan keyin qayta urinib ko‘ring yoki Telegram orqali kiring.' }
  const manzil = clientIp(await headers())
  const XATO = { ok: false, message: 'Login yoki parol noto‘g‘ri. Ko‘p marta xato yozgan bo‘lsangiz, Telegram orqali kiring.' }
  if (rateLimited(manzil, 'kabinet')) return KOP
  if (!raqam) return XATO
  // manzil bilan birga sanaladi: begona odam ataylab xato yozib, yetakchini to‘sib qo‘ya olmaydi. Sutkalik umumiy chegara bazada
  if (rateLimited(`${raqam}|${manzil}`, 'kabinet-hisob')) return KOP
  try {
    const m = await yetakchiByLogin(raqam)
    if (m && !(await urinishBormi(m.id))) return XATO
    const togri = await parolTogri(parol, m?.kabinetHash)
    if (!m || !togri) return XATO
    if (!amaldagi(m)) return { ok: false, message: 'Guvohnomangiz amalda emas. Batafsil ma’lumot olish uchun Kengashga murojaat qiling.' }
    await urinishTozala(m.id)
    await sessiyaOch(m)
    return { ok: true, message: 'Kabinetingiz ochilmoqda…' }
  } catch (e) {
    logError('kabinet-kirish', e)
    return { ok: false, message: 'Kirib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Yetakchi parolini o‘zi qo‘yadi yoki almashtiradi: boshqa qurilmalardagi sessiyalar yopiladi, shu qurilmada kabinet ochiq qoladi */
export async function yetakchiParolQoy(yangi: string, joriy = ''): Promise<{ ok: boolean; message: string }> {
  if (typeof yangi !== 'string' || typeof joriy !== 'string' || yangi.length > 200 || joriy.length > 60) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'kabinet')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  try {
    const m = await sessiyaYetakchisi()
    if (!m) return { ok: false, message: 'Kabinetga qayta kiring.' }
    // ochiq qolgan qurilmadan parol almashtirilmasin: joriy parol yoki yaqinda (10 daqiqa ichida) kirilgan bo‘lishi kerak
    if (!(await sessiyaYangi())) {
      if (!(await urinishBormi(m.id))) return { ok: false, message: 'Xato urinishlar ko‘p. Kabinetdan chiqib, Telegram orqali qayta kiring.' }
      if (!(await parolTogri(joriy, m.kabinetHash))) return { ok: false, message: 'Joriy parol noto‘g‘ri. Unutgan bo‘lsangiz, chiqib, Telegram orqali qayta kiring.' }
    }
    const parol = yangi.trim()
    const xato = parolXatosi(parol, [m.certNo ?? '', m.phone])
    if (xato) return { ok: false, message: xato }
    await parolYoz(m.id, parol, true)
    const y = await yetakchiById(m.id)
    if (y) await sessiyaOch(y)
    const chat = m.tgChat && typeof m.tgChat === 'object' ? m.tgChat.id : null
    if (chat) after(() => xabarBer(chat, 'Yoshlar yetakchisi kabinetingizning paroli almashtirildi. Buni siz qilmagan bo‘lsangiz, darhol shu yerga yozing.'))
    return { ok: true, message: 'Yangi parol saqlandi.' }
  } catch (e) {
    logError('kabinet-parol', e)
    return { ok: false, message: 'Parolni saqlab bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

export async function yetakchiChiqish(): Promise<void> {
  const chat = (await sessiyaEgasi())?.tgChat
  await sessiyaYop()
  const id = typeof chat === 'object' ? chat?.id : chat
  if (id) await versiyaOshir(id)
  await kabinetYop() // shaxsiy kabinet ham shu yerdan ochilgan bo‘lishi mumkin
}
