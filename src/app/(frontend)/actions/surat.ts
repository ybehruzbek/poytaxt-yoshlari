'use server'

import { sql } from '@payloadcms/db-postgres'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, navbatTola } from '@/lib/guvohnoma/navbat'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { SURAT_MAX, suratTayyorla } from '@/lib/guvohnoma/surat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { botYoqilgan } from '@/lib/tgchat/api'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { guvohnomaYubor } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'

/** Guvohnomaga surat qo‘shish yoki uni almashtirish: a’zoning shaxsiy sahifasidan */
export async function suratQoshish(token: string, fd: FormData): Promise<{ ok: boolean; message: string }> {
  const f = fd.get('photo')
  if (typeof token !== 'string' || !(f instanceof File) || !f.size) return { ok: false, message: 'Suratingizni yuklang.' }
  if (f.size > SURAT_MAX) return { ok: false, message: 'Surat hajmi 8 MB dan oshmasin.' }
  if (rateLimited(clientIp(await headers()), 'membership')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  if (navbatTola(8)) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const h = await tokenBoyicha(token)
  if (h?.tur !== 'azo' || guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy') return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
  const eski = typeof h.m.photo === 'number' ? h.m.photo : null
  // bor surat faqat guvohnoma bog‘langan Telegram hisobi tasdiqlangach almashadi: havolani bilgan begona uni o‘zgartira olmasin
  let tg: Awaited<ReturnType<typeof tasdiqlangan>> = null
  if (eski) {
    if (typeof h.m.tgChat !== 'number' || !botYoqilgan()) return { ok: false, message: 'Guvohnomangizga Telegram hisobi bog‘lanmagan. Suratni almashtirish uchun Kengashga murojaat qiling.' }
    tg = await tasdiqlangan(String(fd.get('tgToken') ?? '')).catch(() => null)
    if (!tg || tg.chat.id !== h.m.tgChat) return { ok: false, message: 'Guvohnomangiz bog‘langan Telegram hisobini tasdiqlang.' }
  }
  const s = await navbatda(() => suratTayyorla(f))
  if ('xato' in s) return { ok: false, message: s.xato }
  if (tg && !(await tg.ishlat().catch(() => false))) return { ok: false, message: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }
  const payload = await getPayload({ config })
  let suratId: number | undefined
  try {
    const p = await payload.create({ collection: 'membership-photos', data: {}, file: { data: s.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: s.surat.length }, overrideAccess: true })
    suratId = p.id
    // bitta amal: ikki marta yuborilsa, faqat birinchi surat qo‘yiladi
    const r = await (await drizzle()).execute(sql`UPDATE "memberships" SET "photo_id" = ${suratId}, "updated_at" = now() WHERE "id" = ${h.m.id} AND "photo_id" IS NOT DISTINCT FROM ${eski}::integer RETURNING "id"`)
    if (!r.rows.length) throw new Error('surat shu payt boshqasiga almashgan')
    if (eski) await payload.delete({ collection: 'membership-photos', id: eski, overrideAccess: true }).catch((e) => logError('surat', e))
  } catch (e) {
    logError('surat', e)
    if (suratId) await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    return { ok: false, message: 'Suratni saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
  const id = h.m.id
  after(() => guvohnomaYubor(id, 'Suratingiz qabul qilindi. Yangilangan guvohnomangizni yuboramiz, raqami o‘zgarmadi.'))
  return { ok: true, message: 'Suratingiz qabul qilindi.' }
}
