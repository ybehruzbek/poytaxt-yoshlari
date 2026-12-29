'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'

import { parolYoz, urinishBormi, urinishTozala } from '@/lib/guvohnoma/kabinet'
import { parolTogri, parolXatosi } from '@/lib/guvohnoma/kabinet-parol'
import { amaldagi, yetakchiByChat, yetakchiById, yetakchiByLogin } from '@/lib/guvohnoma/rahbar'
import { sessiyaOch, sessiyaYangi, sessiyaYetakchisi, sessiyaYop } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'

/** Yetakchi sahifasiga kirish: Telegram hisobi tasdiqlangan, unga amaldagi yetakchi guvohnomasi bog‘langan bo‘lishi kerak */
export async function yetakchiKirish(tgToken: string): Promise<{ ok: boolean; message: string }> {
  if (typeof tgToken !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (rateLimited(clientIp(await headers()), 'telegram')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  try {
    const t = await tasdiqlangan(tgToken)
    if (!t || !(await t.ishlat())) return { ok: false, message: 'Tasdiqlash muddati tugagan. Iltimos, qaytadan boshlang.' }
    const m = await yetakchiByChat(t.chat.id)
    if (!m) return { ok: false, message: 'Bu Telegram hisobiga yoshlar yetakchisining amaldagi guvohnomasi bog‘lanmagan. Ariza topshirgan Telegram hisobingizdan kiring.' }
    await sessiyaOch(m)
    return { ok: true, message: 'Sahifangiz ochilmoqda…' }
  } catch (e) {
    logError('yetakchi-kirish', e)
    return { ok: false, message: 'Kirib bo‘lmadi. Iltimos, birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Login (guvohnoma raqami) va parol bilan kirish */
export async function yetakchiParol(login: string, parol: string): Promise<{ ok: boolean; message: string }> {
  if (typeof login !== 'string' || typeof parol !== 'string' || parol.length > 60) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const raqam = login.trim()
  const KOP = { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. 10 daqiqadan keyin qayta urinib ko‘ring yoki Telegram orqali kiring.' }
  if (rateLimited(clientIp(await headers()), 'kabinet')) return KOP
  if (!/^\d{4}-\d{1,8}$/.test(raqam)) return { ok: false, message: 'Login yoki parol noto‘g‘ri.' }
  if (rateLimited(raqam, 'kabinet-hisob')) return KOP // bitta hisobga turli manzildan parol terib ko‘rishdan himoya
  try {
    const m = await yetakchiByLogin(raqam)
    if (m && !(await urinishBormi(m.id))) return { ok: false, message: 'Xato urinishlar ko‘p bo‘lgani uchun parol bilan kirish vaqtincha yopildi. Telegram orqali kiring.' }
    const togri = await parolTogri(parol, m?.kabinetHash)
    if (!m || !togri) return { ok: false, message: 'Login yoki parol noto‘g‘ri.' }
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
  await sessiyaYop()
}
