'use server'

import { sql } from '@payloadcms/db-postgres'

import { avvalgiSurat, cheklovOl, OLIB_TASHLANDI, QAYTARILDI, radQayd, shundanOlingan, YOPIQ } from '@/lib/guvohnoma/surat-cheklov'
import { isSuratSababi, SURAT_SABABI, SURAT_SAHIFADA, type SuratSababi } from '@/lib/guvohnoma/surat-sabab'
import { logError } from '@/lib/log-error'
import { qulfdaYangila } from '@/lib/qulf'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'

import { getPayloadClient, getUser, telegramSessiya } from './auth'
import { isId } from './guard'
import { qayd } from './jurnal'
import { after, revalidatePath } from './keyin'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
type Tur = 'azo' | 'volontyor' | 'rahbar'
const JADVAL = { azo: 'memberships', volontyor: 'volunteers', rahbar: 'officers' } as const
const isTur = (x: unknown): x is Tur => typeof x === 'string' && Object.hasOwn(JADVAL, x)
const NOTOGRI: R = { ok: false, message: 'Noto‘g‘ri so‘rov.' }
const staff = async () => {
  const u = await getUser()
  return u && (u.role === 'admin' || u.role === 'operator') ? u : null
}
const refresh = () => {
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv/suratlar')
  revalidatePath('/boshqaruv')
}

type Hujjat = { tur: Tur; id: number; chat: number | null; raqam: string }
/** Shu surat turgan guvohnomalar: odam bitta suratni a’zolik va koordinatorlikka qo‘ygan bo‘lishi mumkin */
async function egalari(surat: number): Promise<Hujjat[]> {
  const r = await (await drizzle()).execute(sql`SELECT 'rahbar' tur, "id", "tg_chat_id" chat, "cert_no" raqam FROM "officers" WHERE "photo_id" = ${surat} AND "cert_no" IS NOT NULL
    UNION ALL SELECT 'volontyor', "id", "tg_chat_id", "cert_no" FROM "volunteers" WHERE "photo_id" = ${surat} AND "cert_no" IS NOT NULL
    UNION ALL SELECT 'azo', "id", "tg_chat_id", "cert_no" FROM "memberships" WHERE "photo_id" = ${surat} AND "cert_no" IS NOT NULL`)
  return r.rows.map((x) => ({ tur: x.tur as Tur, id: Number(x.id), chat: x.chat === null ? null : Number(x.chat), raqam: String(x.raqam) }))
}

/** Surat hamma guvohnomasidan olinadi, egasiga sababi va yangisini qo‘yish yo‘li bitta xabarda boradi. Fayl 30 kun saqlanadi: xato bo‘lsa, qaytariladi */
async function olib(surat: number, sabab: SuratSababi, admin: boolean): Promise<'olindi' | 'telegramsiz' | 'yoq' | 'ruxsat'> {
  const s = SURAT_SABABI.find((x) => x.v === sabab)!
  const faqatRahbar = 'rahbar' in s
  const l = (await egalari(surat)).filter((d) => !faqatRahbar || d.tur === 'rahbar')
  if (!admin && l.some((d) => d.tur === 'rahbar')) return 'ruxsat'
  const olindi: Hujjat[] = []
  // qator qulflab yangilanadi: egasi shu orada yangisini qo‘ygan bo‘lsa, unga tegilmaydi
  for (const d of l) if (await qulfdaYangila(JADVAL[d.tur], d.id, { photo: null }, sql`"photo_id" = ${surat}`)) olindi.push(d)
  if (!olindi.length) return 'yoq'
  for (const d of olindi) await qayd(JADVAL[d.tur], d.id, OLIB_TASHLANDI, `Talabga mos emas: ${s.x}. ${avvalgiSurat(surat)}`)
  // kiyim sababli koordinatorlikdan olingan surat a’zolikda qoladi va u yerda mos hisoblanadi
  await (await drizzle()).execute(sql`UPDATE "membership_photos" SET "korildi" = now() WHERE "id" = ${surat}`)
  const chatlar = [...new Set(olindi.flatMap((d) => (d.chat === null ? [] : [d.chat])))]
  for (const chat of chatlar) {
    const c = await radQayd(chat)
    const oz = olindi.filter((d) => d.chat === chat)
    const bosh = `Guvohnomangizdagi surat olib tashlandi.\n\nSababi: ${s.x}.\nGuvohnoma raqami: ${oz.map((d) => d.raqam).join(', ')}`
    after(() =>
      c.yopiq
        ? xabarBer(chat, `${bosh}\n\n${YOPIQ}`)
        : xabarBer(
            chat,
            `${bosh}\n\nGuvohnomangiz amal qiladi, hozircha suratsiz.\n\nYangi suratni qanday qo‘yish kerak:\n1. Pastdagi “Yangi surat qo‘yish” tugmasini bosing.\n2. Ochilgan “Ma’lumotlarim” bo‘limida yangi suratni tanlab, saqlang.\n\nTalab: 3×4 hujjat surati, foni toza oq, yuz to‘g‘riga qaragan, tiniq va yirik${oz.some((d) => d.tur === 'rahbar') ? ', kiyim rasmiy' : ''}.\n\n${c.soni >= 2 ? 'Bu ikkinchi holat. Talabga mos bo‘lmagan surat yana qo‘yilsa, surat yuklash imkoniyati cheklanadi.' : 'Olib tashlangan suratni qayta yuklamang: bunday holda surat qo‘yish imkoniyati cheklanadi.'}`,
            [{ text: 'Yangi surat qo‘yish', url: `${SITE}/uz/kabinet/malumotlarim` }],
          ),
    )
  }
  return chatlar.length ? 'olindi' : 'telegramsiz'
}

/** Guvohnoma kartasidagi “Surat talabga mos emas”: a’zo, volontyor va koordinatorda bir xil */
export async function suratRad(surat: number, sabab: string): Promise<R> {
  if (!isId(surat) || !isSuratSababi(sabab)) return NOTOGRI
  const user = await staff()
  if (!user) return { ok: false, message: await ruxsatYoq() }
  try {
    const r = await olib(surat, sabab, user.role === 'admin')
    refresh()
    if (r === 'ruxsat') return { ok: false, message: await ruxsatYoq('Yetakchi va koordinator suratini faqat administrator olib tashlaydi.') }
    if (r === 'yoq') return { ok: false, message: 'Surat shu orada almashtirilgan yoki allaqachon olib tashlangan. Yangi holatini ko‘ring.' }
    return { ok: true, message: r === 'olindi' ? 'Surat olib tashlandi, egasiga sababi yuborildi' : 'Surat olib tashlandi. Egasida Telegram yo‘q, unga o‘zingiz xabar bering' }
  } catch (e) {
    logError('surat', e)
    return { ok: false, message: 'Suratni olib tashlab bo‘lmadi.' }
  }
}

/** “Suratlarni tekshirish” sahifasi: belgilanganlari sababi bilan olinadi, qolganlari mos deb yoziladi va qayta ko‘rsatilmaydi */
export async function suratlarKorildi(l: { surat: number; sabab?: string }[]): Promise<R> {
  const user = await staff()
  if (!user) return { ok: false, message: await ruxsatYoq() }
  if (!Array.isArray(l) || !l.length || l.length > SURAT_SAHIFADA || l.some((x) => !isId(x?.surat) || (x.sabab !== undefined && !isSuratSababi(x.sabab)))) return NOTOGRI
  const rad = l.filter((x) => x.sabab)
  if (rad.length > 1 && (await telegramSessiya())) return { ok: false, message: 'Birdan bir nechta suratni olib tashlash uchun panelga brauzerda parol bilan kiring.' }
  try {
    const mos = l.filter((x) => !x.sabab).map((x) => x.surat)
    const son = { olindi: 0, telegramsiz: 0, yoq: 0, ruxsat: 0 }
    // yetakchi va koordinator suratini faqat administrator tasdiqlaydi: operatorning so‘rovida u navbatda qoladi
    const admin = user.role === 'admin'
    const d = await drizzle()
    const suratlar = sql`(SELECT json_array_elements_text(${JSON.stringify(mos)}::json)::int)`
    if (mos.length) {
      await d.execute(sql`UPDATE "membership_photos" p SET "korildi" = now() WHERE p."korildi" IS NULL AND p."id" IN ${suratlar} AND (${admin} OR NOT EXISTS (SELECT 1 FROM "officers" o WHERE o."photo_id" = p."id"))`)
      if (!admin) son.ruxsat = Number((await d.execute(sql`SELECT count(DISTINCT "photo_id") n FROM "officers" WHERE "photo_id" IN ${suratlar}`)).rows[0].n)
    }
    const tasdiqlandi = mos.length - son.ruxsat
    for (const x of rad) son[await olib(x.surat, x.sabab as SuratSababi, admin)]++
    refresh()
    const gap = [tasdiqlandi && `${tasdiqlandi} tasi mos`, (son.olindi || son.telegramsiz) && `${son.olindi + son.telegramsiz} tasi olib tashlandi`, son.telegramsiz && `${son.telegramsiz} kishida Telegram yo‘q, xabar bormadi`, son.yoq && `${son.yoq} tasi shu orada almashtirilgan`, son.ruxsat && `${son.ruxsat} tasi yetakchi yoki koordinatorniki, uni administrator tekshiradi`]
    return { ok: !son.ruxsat, message: `${gap.filter(Boolean).join(', ')}.` }
  } catch (e) {
    logError('suratlar', e)
    return { ok: false, message: 'Oxirigacha bajarilmadi. Sahifani yangilab, qolganini qayta belgilang.' }
  }
}

/** Xato olib tashlangan surat joyiga qaytadi, egasining hisobidagi ogohlantirish ham olinadi */
export async function suratQaytar(tur: string, id: number, surat: number): Promise<R> {
  if (!isTur(tur) || !isId(id) || !isId(surat)) return NOTOGRI
  const user = await staff()
  if (!user) return { ok: false, message: await ruxsatYoq() }
  if (tur === 'rahbar' && user.role !== 'admin') return { ok: false, message: await ruxsatYoq('Yetakchi va koordinator suratini faqat administrator qaytaradi.') }
  try {
    const d = await drizzle()
    // faqat shu guvohnomadan olingan surat: boshqa odamning surati qo‘yilib qolmaydi
    if (!(await shundanOlingan(tur, id, surat)) || !(await qulfdaYangila(JADVAL[tur], id, { photo: surat }, sql`"photo_id" IS NULL AND "cert_revoked_at" IS NULL`))) return { ok: false, message: 'Surat qaytarilmadi: egasi yangisini qo‘ygan yoki surat o‘chirilgan.' }
    await d.execute(sql`UPDATE "membership_photos" SET "korildi" = now() WHERE "id" = ${surat}`)
    await qayd(JADVAL[tur], id, QAYTARILDI, avvalgiSurat(surat))
    const m = await (await getPayloadClient()).findByID({ collection: JADVAL[tur], id, depth: 0, overrideAccess: true })
    const chat = m.tgChat
    if (typeof chat === 'number') {
      await d.execute(sql`UPDATE "tg_chats" SET "surat_rad" = GREATEST(0, COALESCE("surat_rad", 0) - 1), "surat_yopiq" = false WHERE "id" = ${chat}`)
      after(() => xabarBer(chat, `Guvohnomangizdagi surat xato olib tashlangan edi, u joyiga qaytarildi. Guvohnoma raqami: ${m.certNo}. Yangi surat yuklash shart emas.`))
    }
    refresh()
    return { ok: true, message: 'Surat qaytarildi, egasiga xabar yuborildi' }
  } catch (e) {
    logError('surat', e)
    return { ok: false, message: 'Suratni qaytarib bo‘lmadi.' }
  }
}

/** Surat yuklash cheklovini olish: odam yana surat qo‘ya oladi */
export async function suratRuxsat(tur: string, id: number): Promise<R> {
  if (!isTur(tur) || !isId(id)) return NOTOGRI
  if (!(await staff())) return { ok: false, message: await ruxsatYoq() }
  const m = await (await getPayloadClient()).findByID({ collection: JADVAL[tur], id, depth: 0, overrideAccess: true, disableErrors: true })
  if (typeof m?.tgChat !== 'number') return { ok: false, message: 'Bu guvohnomaga Telegram hisobi bog‘lanmagan.' }
  await cheklovOl(m.tgChat)
  await qayd(JADVAL[tur], id, 'Surat yuklash cheklovi olindi')
  refresh()
  return { ok: true, message: 'Cheklov olindi, endi surat yuklash mumkin' }
}
