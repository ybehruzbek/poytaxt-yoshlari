'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import { xatlovJavobi, yangilikQaror } from '@/lib/tuzilma/baza'
import { TASDIQ, toliqNomi, XULOSA } from '@/lib/tuzilma/tur'

type R = { ok: boolean; message: string }
const YANGI = { ha: 'kengashda', tuzatish: 'tuzatish', yoq: 'rad' } as const

/** Yetakchi o‘z tashkilotidagi tuzilma arizasini tasdiqlaydi, tuzatishga qaytaradi yoki rad etadi. Yakuniy qarorni Kengash qabul qiladi */
export async function tuzilmaTavsiya(id: number, javob: keyof typeof YANGI, xulosa: string, izohIn: string, tasdiq: string[] = []): Promise<R> {
  const izoh = typeof izohIn === 'string' ? izohIn.replace(/\s+/g, ' ').trim().slice(0, 500) : ''
  if (!Number.isSafeInteger(id) || !Object.hasOwn(YANGI, javob)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const view = XULOSA.find((x) => x.v === xulosa)?.v
  if (!view) return { ok: false, message: 'Tuzilma haqiqatan ishlayaptimi, belgilang.' }
  if (javob === 'ha') {
    if (view !== 'doimiy' && view !== 'bazan') return { ok: false, message: 'Ishlamaydigan yoki o‘zingiz bilmaydigan tuzilmani tasdiqlab bo‘lmaydi. Avval tekshiring yoki sababini yozib rad eting.' }
    if (!Array.isArray(tasdiq) || !TASDIQ.every((x) => tasdiq.includes(x.v))) return { ok: false, message: 'Uchala bandni ham tekshirib belgilang: guvohnoma Sizning tasdig‘ingiz asosida beriladi.' }
  }
  if (javob !== 'ha' && izoh.length < 5) return { ok: false, message: 'Sababini yozing: u tuzilma rahbariga yuboriladi.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring.' }
    if (rateLimited(String(y.id), 'yetakchi-tahrir')) return { ok: false, message: 'Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
    const st = YANGI[javob]
    const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "status" = ${st}::"enum_student_orgs_status", "leader_name" = ${y.name}, "leader_note" = ${izoh || null}, "leader_view" = ${view}, "leader_at" = now(), "reason" = ${javob === 'ha' ? null : izoh}, "updated_at" = now()
      WHERE "id" = ${id} AND "status" = 'yetakchida' AND "scope" = 'ott' AND "place" = ${y.place} RETURNING "id", "head_id" AS chat, "name", "kind"`)
    const o = r.rows[0] as { chat: number | null; name: string; kind: string } | undefined
    if (!o) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
    const nomi = toliqNomi(o)
    const sabab = izoh.replace(/\.$/, '')
    if (o.chat)
      after(() =>
        xabarBer(
          Number(o.chat),
          javob === 'ha'
            ? `Yoshlar yetakchisi arizangizni ko‘rib chiqdi: ${nomi}.\nArizani endi Kengash ko‘rib chiqadi.`
            : javob === 'tuzatish'
              ? `Tuzilma arizangiz tuzatishga qaytarildi: ${nomi}.\nSababi: ${sabab}.\n\nTuzatish: ${SITE}/uz/kabinet/tuzilmam/t${id}`
              : `Tuzilma arizangiz rad etildi: ${nomi}.\nSababi: ${sabab}.`,
        ),
      )
    revalidatePath('/[locale]/yetakchi', 'layout')
    return { ok: true, message: javob === 'ha' ? 'Ariza Kengashga yuborildi.' : javob === 'tuzatish' ? 'Ariza tuzatishga qaytarildi.' : 'Ariza rad etildi.' }
  } catch (e) {
    logError('tuzilma-tavsiya', e)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Xatlov: yetakchi rahbari hali ariza bermagan tuzilma haqiqatan bor-yo‘qligini belgilaydi */
export async function xatlovBelgila(id: number, javob: string): Promise<R> {
  if (!Number.isSafeInteger(id) || typeof javob !== 'string') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring.' }
    // ro‘yxat uzun bo‘lishi mumkin: har bir tuzilma alohida bosiladi, chegara kengroq
    if (rateLimited(String(y.id), 'material')) return { ok: false, message: 'Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
    if (!(await xatlovJavobi(id, y.place, javob, y.name))) return { ok: false, message: 'Tuzilma topilmadi.' }
    revalidatePath('/[locale]/yetakchi', 'layout')
    return { ok: true, message: 'Saqlandi.' }
  } catch (e) {
    logError('tuzilma-xatlov', e)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Ro‘yxatdan o‘tgan tuzilma keyin to‘xtab qolishi mumkin: yetakchi xulosasini istalgan vaqtda yangilaydi, baho qayta hisoblanadi */
export async function xulosaYangila(id: number, xulosa: string): Promise<R> {
  const view = XULOSA.find((x) => x.v === xulosa)?.v
  if (!Number.isSafeInteger(id) || !view) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring.' }
    if (rateLimited(String(y.id), 'yetakchi-tahrir')) return { ok: false, message: 'Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
    // updated_at o‘zgarmaydi: u rahbar ma’lumotni qachon yangilaganini ko‘rsatadi
    const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "leader_view" = ${view}, "leader_name" = ${y.name}, "leader_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' AND "scope" = 'ott' AND "place" = ${y.place} RETURNING "id"`)
    if (!r.rows.length) return { ok: false, message: 'Tuzilma topilmadi.' }
    revalidatePath('/[locale]/yetakchi', 'layout')
    return { ok: true, message: 'Xulosangiz saqlandi.' }
  } catch (e) {
    logError('tuzilma-xulosa', e)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}

/** Yetakchi o‘z tashkilotidagi tuzilma yangiligini saytga chiqaradi, chiqarmaydi yoki keyin olib tashlaydi */
export async function tuzilmaYangiligi(id: number, ha: boolean, sababIn: string): Promise<R> {
  const sabab = typeof sababIn === 'string' ? sababIn.replace(/\s+/g, ' ').trim().slice(0, 300) : ''
  if (!Number.isSafeInteger(id) || typeof ha !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (!ha && sabab.length < 5) return { ok: false, message: 'Sababini yozing: u rahbarga yuboriladi.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring.' }
    if (rateLimited(String(y.id), 'yetakchi-tahrir')) return { ok: false, message: 'Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
    const r = await yangilikQaror(id, ha, sabab, `Yetakchi: ${y.name}`, y.place)
    if (r.ok) {
      revalidatePath('/[locale]/yetakchi', 'layout')
      revalidatePath('/[locale]/faoliyat/talabalar-tuzilmalari', 'layout')
    }
    if (r.keyin) after(r.keyin)
    return { ok: r.ok, message: r.message }
  } catch (e) {
    logError('tuzilma-yangilik', e)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.' }
  }
}
