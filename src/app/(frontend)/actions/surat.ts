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
import { guvohnomaYubor } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'

/** Suratsiz guvohnomaga surat qo‘shish: a’zoning shaxsiy sahifasidan. Bor suratni bu yerda almashtirib bo‘lmaydi. */
export async function suratQoshish(token: string, fd: FormData): Promise<{ ok: boolean; message: string }> {
  const f = fd.get('photo')
  if (typeof token !== 'string' || !(f instanceof File) || !f.size) return { ok: false, message: 'Suratingizni yuklang.' }
  if (f.size > SURAT_MAX) return { ok: false, message: 'Surat hajmi 8 MB dan oshmasin.' }
  if (rateLimited(clientIp(await headers()), 'membership')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  if (navbatTola(8)) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const h = await tokenBoyicha(token)
  if (h?.tur !== 'azo' || guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy') return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
  if (h.m.photo) return { ok: false, message: 'Guvohnomangizda surat bor.' }
  const s = await navbatda(() => suratTayyorla(f))
  if ('xato' in s) return { ok: false, message: s.xato }
  const payload = await getPayload({ config })
  let suratId: number | undefined
  try {
    const p = await payload.create({ collection: 'membership-photos', data: {}, file: { data: s.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: s.surat.length }, overrideAccess: true })
    suratId = p.id
    // bitta amal: ikki marta yuborilsa, faqat birinchi surat qo‘yiladi
    const r = await (await drizzle()).execute(sql`UPDATE "memberships" SET "photo_id" = ${suratId}, "updated_at" = now() WHERE "id" = ${h.m.id} AND "photo_id" IS NULL RETURNING "id"`)
    if (!r.rows.length) throw new Error('surat allaqachon bor')
  } catch (e) {
    logError('surat', e)
    if (suratId) await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    return { ok: false, message: 'Suratni saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
  const id = h.m.id
  after(() => guvohnomaYubor(id, 'Suratingiz qabul qilindi. Suratli guvohnomangizni yuboramiz.'))
  return { ok: true, message: 'Suratingiz qabul qilindi.' }
}
