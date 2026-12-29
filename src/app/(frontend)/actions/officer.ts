'use server'

import { sql } from '@payloadcms/db-postgres'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { FUQAROLIK, type Fuqarolik, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { FAKULTET_MAX, fakultetTogri, GURUHLAR, isLavozim, lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, sanaTogri, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { amaldagiYetakchi, kengashOttlari, yetakchiKaliti, yonalishlar } from '@/lib/guvohnoma/rahbar'
import { yangiKod, yangiToken } from '@/lib/guvohnoma/raqam'
import { ISM, ismJoriy, SURAT_MAX, suratTayyorla } from '@/lib/guvohnoma/surat'
import { logError } from '@/lib/log-error'
import { isJins } from '@/lib/shaxs'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { telefonNorm } from '@/lib/telefon'
import { botYoqilgan } from '@/lib/tgchat/api'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'

export type OfficerField = 'post' | 'lastName' | 'firstName' | 'patronymic' | 'gender' | 'citizenship' | 'phone' | 'email' | 'place' | 'unit' | 'appointedAt' | 'telegram' | 'photo' | 'consent'
export type OfficerState = { ok: boolean; message: string; errors?: Partial<Record<OfficerField, string>>; token?: string }

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
const BELGILANGAN = 'Iltimos, belgilangan maydonlarni tekshiring.'

/** Yoshlar yetakchisi yoki koordinator guvohnomasiga ariza. Guvohnoma faqat tasdiqlangach beriladi. */
export async function submitOfficer(fd: FormData): Promise<OfficerState> {
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }

  const post = str(fd.get('post'))
  if (!isLavozim(post)) return { ok: false, errors: { post: 'Faoliyat turingizni tanlang.' }, message: BELGILANGAN }
  const L = lavozim(post)
  const [familiya, ism, otasi, phone, email, place, unit, appointedAt] = ['lastName', 'firstName', 'patronymic', 'phone', 'email', 'place', 'unit', 'appointedAt'].map((k) => str(fd.get(k)))
  const [lastName, firstName] = [familiya, ism].map((x) => ismShakli(ismJoriy(x)))
  const gender = str(fd.get('gender'))
  const ota = otaIsmi(otasi.slice(0, 60), isJins(gender) ? gender : null)
  const patronymic = ota.nom
  const citizenship = str(fd.get('citizenship')) as Fuqarolik
  const photo = fd.get('photo')
  const bugun = bugunSana()
  const errors: NonNullable<OfficerState['errors']> = {}

  if (!ISM.test(lastName)) errors.lastName = 'Familiyangizni lotin yozuvida kiriting.'
  if (!ISM.test(firstName)) errors.firstName = 'Ismingizni lotin yozuvida kiriting.'
  else if (ornAlmashgan(lastName, firstName)) errors.firstName = 'Ism va familiya o‘rni almashgan ko‘rinadi. Tekshirib, to‘g‘rilang.'
  if (!ISM.test(otasi) || !ISM.test(patronymic)) errors.patronymic = 'Otangizning ismini lotin yozuvida kiriting.'
  else if (ota.xato) errors.patronymic = ota.xato
  if (!isJins(gender)) errors.gender = 'Jinsingizni tanlang.'
  if (!FUQAROLIK.some((f) => f.v === citizenship)) errors.citizenship = 'Fuqaroligingizni tanlang.'
  const phoneNorm = telefonNorm(phone) ?? ''
  if (!phoneNorm) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) errors.email = 'Elektron pochta manzilini to‘g‘ri kiriting.'
  if (!(await kengashOttlari()).includes(place)) errors.place = 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.'
  if (post === 'fakultet' && !fakultetTogri(unit)) errors.unit = `Fakultet nomini lotin yozuvida, nuqta va havolasiz kiriting (${FAKULTET_MAX} belgigacha).`
  if (post === 'yonalish' && !(await yonalishlar()).includes(unit)) errors.unit = 'Yo‘nalishingizni tanlang.'
  if (post === 'hududiy' && !GURUHLAR.includes(unit)) errors.unit = 'Hududiy guruhingizni tanlang.'
  if (!sanaTogri(appointedAt)) errors.appointedAt = `${L.sana}ni to‘liq kiriting.`
  else if (appointedAt > bugun) errors.appointedAt = 'Sana bugungi kundan keyin bo‘lishi mumkin emas.'
  else if (vakolatOxiri(appointedAt) <= bugun) errors.appointedAt = 'Ko‘rsatilgan sanadan boshlab 2,5 yillik vakolat muddati tugagan.'
  if (!(photo instanceof File) || !photo.size) errors.photo = 'Suratingizni yuklang.'
  else if (photo.size > SURAT_MAX) errors.photo = 'Surat hajmi 8 MB dan oshmasin.'
  const tg = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken'))).catch(() => null) : null
  if (botYoqilgan() && !tg) errors.telegram = fd.get('tgToken') ? 'Tasdiq muddati tugagan yoki ariza allaqachon yuborilgan. Botni tekshiring: javob kelgan bo‘lishi mumkin. Kelmagan bo‘lsa, hisobingizni qaytadan tasdiqlang.' : 'Telegram hisobingiz tasdiqlanmagan. Botni oching va undan kelgan 6 xonali kodni kiriting.'
  if (fd.get('consent') !== 'on') errors.consent = 'Shaxsiy ma’lumotlaringizni qayta ishlashga rozilik bildiring.'
  if (Object.keys(errors).length || !isJins(gender)) return { ok: false, errors, message: BELGILANGAN }

  if (rateLimited(clientIp(await headers()), 'yetakchi')) return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  const obuna = tg ? await obunaXatosi(tg.chat, 'ariza') : null
  if (obuna) return { ok: false, errors: { telegram: obuna }, message: BELGILANGAN }
  if (tg) {
    // bitta odamga bir faoliyat turi bo‘yicha bitta ariza va bitta amaldagi guvohnoma; muddati tugashiga bir oy qolsa, yangisi olinadi
    const bor = (await (await getPayload({ config })).find({ collection: 'officers', where: { and: [{ tgChat: { equals: tg.chat.id } }, { post: { equals: post } }, { status: { in: ['yangi', 'tavsiya', 'qabul'] } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
    if (bor.some((o) => o.status !== 'qabul')) return { ok: false, errors: { telegram: 'Bu Telegram hisobi bilan shu faoliyat turiga ariza berilgan. Natija botga keladi.' }, message: BELGILANGAN }
    const amalda = bor.find((o) => guvohnomaHolati(o, bugunSana(new Date(Date.now() + 30 * 86_400_000))) === 'haqiqiy')
    if (amalda) return { ok: false, errors: { telegram: `Sizda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${amalda.certNo}. Ma’lumoti o‘zgargan bo‘lsa, botga yozing.` }, message: BELGILANGAN }
  }
  if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const r = await navbatda(() => suratTayyorla(photo as File), true)
  if ('xato' in r) return { ok: false, errors: { photo: r.xato }, message: BELGILANGAN }
  const { surat } = r
  if (tg && !(await tg.ishlat().catch(() => false))) return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: BELGILANGAN }

  const payload = await getPayload({ config })
  let suratId: number | undefined
  try {
    const name = [lastName, firstName, patronymic].filter(Boolean).join(' ')
    // OTTda amaldagi yetakchi bo‘lmasa, ariza to‘g‘ridan to‘g‘ri Kengashga boradi
    const yetakchi = YETAKCHI_KORADI.includes(post) ? await amaldagiYetakchi(place) : null
    const s = await payload.create({ collection: 'membership-photos', data: {}, file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length }, overrideAccess: true })
    suratId = s.id
    const token = yangiToken()
    await payload.create({
      collection: 'officers',
      data: {
        status: yetakchi ? 'tavsiya' : 'yangi',
        post,
        name,
        lastName,
        firstName,
        patronymic: patronymic || undefined,
        gender,
        citizenship,
        phone: phoneNorm,
        email,
        place,
        unit: post === 'yetakchi' ? undefined : unit,
        appointedAt,
        photo: suratId,
        tgChat: tg?.chat.id,
        certToken: token,
        certCode: yangiKod(),
      },
      overrideAccess: true,
    })
    after(async () => {
      if (tg) await xabarBer(tg.chat.id, `Arizangiz qabul qilindi: ${L.t.toLowerCase()} guvohnomasi. ${yetakchi ? 'Uni avval oliy ta’lim tashkilotingizning yoshlar yetakchisi, so‘ng Kengash ko‘rib chiqadi.' : 'Uni Kengash ko‘rib chiqadi.'}\n\nAriza holati: ${SITE}/uz/guvohnoma/${token}\n\nHavola shaxsiy, uni boshqalarga bermang.`)
      if (typeof yetakchi?.tgChat === 'number') await xabarBer(yetakchi.tgChat, `Koordinatorlikka yangi ariza: ${name}. ${L.t}, ${unit}.\n\nKo‘rib chiqish: ${SITE}/uz/guvohnoma/${yetakchi.certToken}#koordinatorlar`)
    })
    return { ok: true, token, message: 'Arizangiz qabul qilindi.' }
  } catch (err) {
    logError('yetakchi-ariza', err)
    await tg?.qaytar()
    if (suratId) await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** OTT yetakchisi o‘z koordinatorining arizasini tasdiqlaydi yoki rad etadi. Yakuniy qarorni administrator qabul qiladi. */
export async function koordinatorJavob(token: string, id: number, ha: boolean): Promise<{ ok: boolean; message: string }> {
  if (typeof token !== 'string' || !Number.isSafeInteger(id) || typeof ha !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const y = await yetakchiKaliti(token)
    if (!y) return { ok: false, message: 'Bu amal faqat amaldagi yoshlar yetakchisiga ruxsat etilgan.' }
    // bitta amal: shu payt administrator qaror qilib ulgurgan bo‘lsa, uning qarori o‘zgarmaydi
    const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'yangi', "leader_review" = ${ha ? 'ha' : 'yoq'}::"enum_officers_leader_review", "updated_at" = now()
      WHERE "id" = ${id} AND "status" = 'tavsiya' AND "place" = ${y.place} AND "post" IN ('fakultet', 'yonalish') AND "cert_no" IS NULL RETURNING "id"`)
    if (!r.rows.length) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
    return { ok: true, message: ha ? 'Ariza tasdiqlandi va Kengashga yuborildi.' : 'Ariza bo‘yicha rad javobingiz Kengashga yuborildi.' }
  } catch (err) {
    logError('yetakchi-javob', err)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
