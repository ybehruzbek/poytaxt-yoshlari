'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'

import { sql } from '@payloadcms/db-postgres'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { fakultetNomi, KURSLAR, talimTogri, YONALISHLAR, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, fakultetTogri, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { drizzle } from '@/lib/tgchat/yozish'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/**
 * Koordinator o‘zini boshlang‘ich tashkilot sahifasida ko‘rsatishga rozilik beradi yoki rozilikni qaytarib oladi.
 * Eski shaklda ariza berganlar yetishmayotgan ma’lumotni shu yerda to‘ldiradi; bor ma’lumot bu yerdan o‘zgarmaydi.
 */
export async function koordinatorSayt(token: string, fd: FormData): Promise<R> {
  if (typeof token !== 'string') return xato('Noto‘g‘ri so‘rov.')
  if (rateLimited(clientIp(await headers()), 'kalit')) return xato('Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.')
  const h = await tokenBoyicha(token)
  if (h?.tur !== 'rahbar' || !YETAKCHI_KORADI.includes(h.m.post) || h.m.status === 'rad' || (h.m.certNo && guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy')) return xato('Havola amal qilmaydi. Sahifani yangilang.')
  const { m } = h
  const olib = fd.get('amal') === 'olib'
  const data: { publish: boolean; direction?: string; faculty?: string; major?: string; course?: string; unit?: string } = { publish: !olib }
  if (!olib) {
    // yo‘nalish va fakultetni faqat hali hech kim tasdiqlamagan arizada to‘ldirish mumkin: keyin uni Kengash ko‘rib chiqadi
    if (((m.post !== 'fakultet' && !m.direction) || (m.post !== 'yonalish' && !m.faculty)) && (m.certNo || m.leaderReview || m.status === 'qabul')) return xato('Yo‘nalish yoki fakultet nomini Kengash to‘ldiradi. Iltimos, botga yozing.')
    if (m.post !== 'fakultet' && !m.direction) {
      const y = str(fd.get('direction'))
      const nom = y === 'boshqa' ? yonalishNomi(toJoriyAlifbo(str(fd.get('directionOther')).slice(0, FAKULTET_MAX + 1))) : y
      if (y === 'boshqa' ? !fakultetTogri(nom) : !(YONALISHLAR as readonly string[]).includes(nom)) return xato('Yo‘nalishingizni tanlang yoki nomini lotin yozuvida kiriting.')
      data.direction = nom
    }
    if (m.post !== 'yonalish' && !m.faculty) {
      data.faculty = fakultetNomi(toJoriyAlifbo(str(fd.get('faculty')).slice(0, FAKULTET_MAX + 1)))
      if (!fakultetTogri(data.faculty)) return xato('Fakultet nomini lotin yozuvida, nuqta va havolasiz kiriting.')
    }
    if (!m.major) {
      data.major = toJoriyAlifbo(str(fd.get('major')).slice(0, 120))
      if (!talimTogri(data.major)) return xato('Ta’lim yo‘nalishi nomini lotin yozuvida, nuqta va havolasiz to‘liq kiriting.')
    }
    if (!m.course) {
      data.course = str(fd.get('course'))
      if (!KURSLAR.some((k) => k.l.includes(data.course!))) return xato('Kursingizni ro‘yxatdan tanlang.')
    }
    if (fd.get('consent') !== 'on') return xato('Ma’lumotlaringiz saytda ko‘rsatilishiga rozilik bildiring.')
    if (data.direction || data.faculty) data.unit = [data.direction ?? m.direction, data.faculty ?? m.faculty].filter(Boolean).join(', ')
  }
  const tg = await tasdiqlangan(str(fd.get('tgToken'))).catch(() => null)
  if (!tg || tg.chat.id !== m.tgChat) return xato('Ariza bergan Telegram hisobingizni tasdiqlang.')
  if (!(await tg.ishlat().catch(() => false))) return xato('Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.')
  try {
    // faqat shu ustunlar yoziladi va holat bazaning o‘zida tekshiriladi: shu payt bekor qilingan yoki tasdiqlangan yozuv qayta tiklanib qolmaydi
    const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "publish" = ${data.publish}, "direction" = COALESCE("direction", ${data.direction ?? null}), "faculty" = COALESCE("faculty", ${data.faculty ?? null}),
        "major" = COALESCE("major", ${data.major ?? null}), "course" = COALESCE("course", ${data.course ?? null}), "unit" = COALESCE(${data.unit ?? null}, "unit"), "updated_at" = now()
      WHERE "id" = ${m.id} AND "status" <> 'rad' AND "cert_revoked_at" IS NULL AND "cert_no" IS NOT DISTINCT FROM ${m.certNo ?? null} AND "leader_review" IS NOT DISTINCT FROM ${m.leaderReview ?? null}::"enum_officers_leader_review"
        ${data.direction || data.faculty ? sql`AND "status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL AND "leader_review" IS NULL` : sql``} RETURNING "id"`)
    if (!r.rows.length) {
      await tg.qaytar()
      return xato('Arizangiz holati shu orada o‘zgardi. Sahifani yangilang.')
    }
    revalidatePath('/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi', 'page')
    return { ok: true, message: olib ? 'Ma’lumotlaringiz sahifadan olindi.' : 'Saqlandi.' }
  } catch (e) {
    logError('koordinator-sayt', e)
    await tg.qaytar()
    return xato('Saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.')
  }
}
