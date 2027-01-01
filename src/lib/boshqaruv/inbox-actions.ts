'use server'

import { avvalgiSurat, cheklovOl, OLIB_TASHLANDI, radQayd, YOPIQ } from '@/lib/guvohnoma/surat-cheklov'
import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { sql } from '@payloadcms/db-postgres'
import type { Payload, Where } from 'payload'

import { darajaNomi, isDaraja } from '@/lib/guvohnoma/daraja'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { isBand, isJins } from '@/lib/shaxs'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { qulfdaYangila } from '@/lib/qulf'
import { drizzle } from '@/lib/tgchat/yozish'
import { birmaBir, boshqaAmaldagi } from '@/lib/guvohnoma/takror'
import { volRadXabari } from '@/lib/guvohnoma/volontyor-rad'
import { volBekorXabari, volBer, volBorMatni, volBoshqasi, VOL_TABRIK, volSora, volYubor } from '@/lib/guvohnoma/volontyor'
import { volontyorgaXabar } from '@/lib/tgchat/volontyor'
import type { Achievement, Membership } from '@/payload-types'

import { after, revalidatePath } from './keyin'
import { yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { bosqichQoy } from '@/lib/guvohnoma/bosqich-ber'
import { anketaOl, anketaYetarli, anketaYoqilgan } from '@/lib/anketa/baza'

import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { kindBySlug } from './inbox-config'
import { ustunYoz } from './ustun'
import { parolsiz, ruxsatYoq } from './ruxsat'
import { qayd } from './jurnal'
import { azolikMuddatiniMosla } from '@/lib/guvohnoma/saylangan'

type R = { ok: boolean; message: string }

/** Kiruvçi xabarlar bilan faqat admin va operator işlaydi (Payload ruxsatlari ham şuni talab qiladi) */
async function staff() {
  const user = await getUser()
  return user && (user.role === 'admin' || user.role === 'operator') ? user : null
}

const refresh = () => {
  revalidatePath('/boshqaruv/kiruvchi', 'layout')
  revalidatePath('/boshqaruv')
}

const OZGARGAN = 'Bu yozuvni shu orada boshqa xodim ko‘rib chiqqan. Yangi holatini ko‘rib, qaytadan qaror qiling.'

/** Volontyor holati. Tekshiruv, holat va guvohnoma bitta qulf ostida o‘zgaradi: ikki xodim bir vaqtda qabul va rad qila olmaydi */
async function volontyorHolati(payload: Payload, id: number, status: string, nomi: string, sabab: string, korilgan?: string): Promise<R> {
  const r = await birmaBir(async () => {
    const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true })
    if (v.status === status) return null
    if (korilgan && v.status !== korilgan) return OZGARGAN
    const boshqa = status === 'qabul' ? await volBoshqasi(payload, v) : null
    if (boshqa) return volBorMatni(boshqa)
    if (!(await ustunYoz('volunteers', id, 'status', status, v.status))) return OZGARGAN
    // ma’lumoti to‘liq bo‘lsa, guvohnoma darhol beriladi; berilmay qolsa, qabul bekor bo‘lmaydi: xodim buni biladi va uni alohida tugma bilan beradi
    let berilmadi = false
    const g = status === 'qabul' ? await volBer(payload, id).catch((err) => (logError('volontyor-guvohnoma', err), (berilmadi = true), null)) : null
    // ro‘yxatdan chiqarilgan volontyorning guvohnomasi ham kuchini yo‘qotadi
    const bekor = v.status === 'qabul' && !!v.certNo && !v.certRevokedAt
    if (bekor) await (await drizzle()).execute(sql`UPDATE "volunteers" SET "cert_revoked_at" = now(), "updated_at" = now() WHERE "id" = ${id}`)
    return { v, g, berilmadi, bekor }
  })
  if (!r) return { ok: true, message: `Holat: ${nomi}` }
  if (typeof r === 'string') return { ok: false, message: r }
  const { v, g, berilmadi, bekor } = r
  const chat = typeof v.tgChat === 'number' ? v.tgChat : null
  let xabar = ''
  /** Natija odamga ham aytiladi; Telegrami bo‘lmasa, xodim buni biladi */
  const ayt = (matn: string) => {
    if (chat) after(() => xabarBer(chat, matn))
    xabar = chat ? '. Volontyorga xabar yuborildi' : '. Volontyorga xabar bormadi: Telegrami yo‘q'
  }
  if (status === 'qabul') {
    // qabul qilingan volontyorga xabar va yopiq guruh havolasi bir marta boradi. Guvohnoma avval beriladi: bekor qilingani tiklangan bo‘lsa, taklif ham ketadi
    const x = await volontyorgaXabar(id).catch(() => null)
    if (g) after(() => volYubor(g, VOL_TABRIK))
    // eski shakldagi arizada yetishmayotgani so‘raladi
    else if (chat && !berilmadi) after(async () => void (await volSora(payload, await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true }))))
    xabar = `${x ? `. ${x.message}` : ''}${g ? `. Guvohnoma berildi: ${g.certNo}` : berilmadi ? '. Guvohnoma berilmadi: “Guvohnoma berish” tugmasini bosing' : chat ? '. Yetishmayotgan ma’lumot so‘raldi' : ''}`
  }
  if (status === 'suhbat') ayt('Volontyorlik arizangiz bo‘yicha suhbatga taklif qilindingiz. Suhbat vaqti va joyini Kengash mutaxassisi Sizga xabar qiladi.')
  if (bekor) after(() => volBekorXabari(v, sabab))
  else if (status === 'rad') ayt(volRadXabari(sabab))
  // guruhga kirib ulgurgan bo‘lishi mumkin: bot odamni o‘zi chiqarmaydi, xodim ogohlantiriladi
  if (v.status === 'qabul' && v.invitedAt) xabar += '. Guruh havolasi avval yuborilgan: zarur bo‘lsa, uni Telegram guruhidan o‘zingiz chiqaring'
  await qayd('volunteers', id, `Holat: ${nomi}`, status === 'rad' ? sabab : undefined)
  after(() => guruhdaBelgila([`volontyor:${id}`], nomi))
  refresh()
  return { ok: true, message: `Holat: ${nomi}${xabar}` }
}

export async function setInboxStatus(slug: string, id: number, status: string, /** volontyorlik arizasi rad etilganda arizachiga yuboriladi */ sababIn = '', /** xodim ko‘rib turgan holat: shu orada boshqasi qaror qilgan bo‘lsa, qaror ustiga yozilmaydi */ korilgan?: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  const kind = kindBySlug(slug)
  // yetakchi va koordinatorlar holati faqat tasdiqlash amallari orqali o‘zgaradi (officer-actions.ts)
  if (!user || !kind || kind.slug === 'officers' || kind.slug === 'level-requests') return { ok: false, message: await ruxsatYoq() }
  const st = kind.statuses.find((s) => s.v === status)
  if (!st) return { ok: false, message: 'Noto‘g‘ri holat.' }
  const sabab = str(sababIn, 300).trim().replace(/\s+/g, ' ')
  if (kind.slug === 'volunteers' && status === 'rad' && sabab.length < 5) return { ok: false, message: 'Rad etish sababini tanlang yoki yozing, u arizachiga yuboriladi.' }
  const payload = await getPayloadClient()
  try {
    if (kind.slug === 'volunteers') return await volontyorHolati(payload, id, status, st.t, sabab, korilgan)
    const e = (await payload.findByID({ collection: kind.slug, id, depth: 0, overrideAccess: true })) as { status?: string | null }
    if (e.status === status) return { ok: true, message: `Holat: ${st.t}` }
    if (korilgan && e.status !== korilgan) return { ok: false, message: OZGARGAN }
    const ijro = kind.slug === 'appeals' ? (e as { ijro?: string | null }).ijro : null
    if (ijro === 'yetakchida' || ijro === 'natija') return { ok: false, message: 'Murojaat yetakchi ijrosida. Natijasini qabul qiling yoki uni Kengashga qaytarib oling.' }
    if (kind.slug === 'appeals' && status === 'yopildi') return { ok: false, message: 'Murojaat javob bilan yopiladi: “Javob berish” tugmasini bosing.' }
    let xabar = ''

    if (kind.slug === 'memberships') {
      const m = e as unknown as Membership
      // “Tekshirish kerak” holati faqat qaror tugmalari bilan yopiladi (takror-actions.ts)
      if (status === 'tekshir' || m.status === 'tekshir') return { ok: false, message: 'Bu arizada “O‘sha odam” yoki “Boshqa odam” tugmasini tanlang.' }
      // aks holda bitta bosish guvohnomani xabarsiz kuchsizlantirardi
      // eski shakldagi arizaga guvohnoma berilmaydi: “qabul” bosilsa, odam a’zo bo‘lgandek ko‘rinib qolardi
      if (status === 'qabul') return { ok: false, message: 'Bu ariza eski shaklda berilgan, guvohnoma yaratilmaydi. Odam arizani saytda qaytadan to‘ldirishi kerak.' }
      if (m.certNo) return { ok: false, message: 'Guvohnoma berilgan. Uni pastdagi “Guvohnomani bekor qilish” tugmasi bilan bekor qiling.' }
      xabar = '. A’zoga xabar yuborilmadi'
    }
    if (kind.slug === 'achievements') {
      const y = e as unknown as Achievement
      // rad etish sababsiz bo‘lmaydi: u alohida amal bilan yuboriladi (yutuq-actions.ts)
      if (status === 'rad') return { ok: false, message: 'Rad etish uchun pastdagi ro‘yxatdan sababini tanlang.' }
      if (status === 'qabul' && !y.file && !y.link) return { ok: false, message: 'Hujjat yoki havola biriktirilmagan. Dalilsiz ma’lumot tasdiqlanmaydi.' }
      const u = await (await drizzle()).execute(sql`UPDATE "achievements" SET "status" = ${status}::"enum_achievements_status", "reason" = NULL, "decided_at" = ${status === 'qabul' ? new Date().toISOString() : null}::timestamptz, "updated_at" = now() WHERE "id" = ${id} AND "status"::text = ${y.status} RETURNING "id"`)
      if (!u.rows.length) return { ok: false, message: OZGARGAN }
      if (status === 'qabul') after(() => xabarBer(y.chat as number, `Kengash tasdiqladi: ${y.title}.\n\nEndi u kabinetingizda va portfolioda “Tasdiqlangan” belgisi bilan ko‘rinadi.`, [{ text: 'Kabinet', url: `${SITE}/uz/kabinet/yutuqlarim` }]))
      await qayd('achievements', id, `Holat: ${st.t}`)
      refresh()
      return { ok: true, message: `Holat: ${st.t}` }
    }

    if (!(await ustunYoz(kind.slug, id, 'status', status, e.status ?? undefined))) return { ok: false, message: OZGARGAN }
    await qayd(kind.slug, id, `Holat: ${st.t}`)
    if (kind.slug === 'appeals') after(() => guruhdaBelgila([`murojaat:${id}`], st.t))
    refresh()
    return { ok: true, message: `Holat: ${st.t}${xabar}` }
  } catch (err) {
    logError('holat', err)
    return { ok: false, message: 'Holatni o‘zgartirib bo‘lmadi.' }
  }
}

/** Jinsi yoki bandligini xodim belgilaydi; bo‘sh qiymat — “ko‘rsatilmagan” */
export async function shaxsBelgila(slug: string, id: number, maydon: 'gender' | 'band', v: string): Promise<R> {
  const user = await staff()
  if (!user || (slug !== 'memberships' && slug !== 'volunteers')) return { ok: false, message: await ruxsatYoq() }
  const togri = (maydon === 'gender' && (v === '' || isJins(v))) || (maydon === 'band' && (v === '' || isBand(v)))
  if (!isId(id) || !togri) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    if (!(await ustunYoz(slug, id, maydon, v || null))) return { ok: false, message: 'Yozuv topilmadi.' }
    refresh()
    return { ok: true, message: 'Saqlandi' }
  } catch {
    return { ok: false, message: 'Saqlab bo‘lmadi.' }
  }
}

export async function saveInboxNote(slug: string, id: number, noteIn: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const note = str(noteIn, 5000)
  const user = await staff()
  const kind = kindBySlug(slug)
  if (!user || !kind || kind.slug === 'text-errors') return { ok: false, message: await ruxsatYoq() }
  try {
    if (!(await ustunYoz(kind.slug, id, 'note', note.slice(0, 5000)))) return { ok: false, message: 'Yozuv topilmadi.' }
    refresh()
    return { ok: true, message: 'Izoh saqlandi' }
  } catch {
    return { ok: false, message: 'Izohni saqlab bo‘lmadi.' }
  }
}

async function bosqichArizalariniOchir(payload: Payload, where: Where) {
  const r = await payload.find({ collection: 'level-requests', where, limit: 100, depth: 0, pagination: false, overrideAccess: true })
  for (const q of r.docs) await payload.delete({ collection: 'level-requests', id: q.id, overrideAccess: true })
}

/** Öçiriş — faqat administrator; murojaat bilan birga unga biriktirilgan maxfiy fayl ham öçiriladi */
export async function deleteInboxItem(slug: string, id: number): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await getUser()
  const kind = kindBySlug(slug)
  if (!user || user.role !== 'admin' || !kind) return { ok: false, message: await ruxsatYoq('O‘chirish faqat administratorga ruxsat etilgan.') }
  const rad = await parolsiz()
  if (rad) return { ok: false, message: rad }
  const payload = await getPayloadClient()
  try {
    // a’zo o‘chirilsa, uning bosqich arizalari ham dalil fayllari bilan o‘chadi
    if (kind.slug === 'memberships' || kind.slug === 'level-requests') await bosqichArizalariniOchir(payload, kind.slug === 'memberships' ? { member: { equals: id } } : { id: { equals: id } })
    if (kind.slug === 'level-requests') {
      await qayd('level-requests', id, 'Yozuv o‘chirildi')
      refresh()
      return { ok: true, message: 'O‘chirildi' }
    }
    const doc = await payload.delete({ collection: kind.slug, id, depth: 0, user, overrideAccess: false })
    await qayd(kind.slug, id, 'Yozuv o‘chirildi', (doc as { certNo?: string | null }).certNo ?? undefined)
    // amaldagi guvohnomasi bor odam o‘chirilsa, kartasi botdan ham olinadi va o‘ziga aytiladi
    const g = doc as { certNo?: string | null; certRevokedAt?: string | null; tgChat?: number | null }
    const { certNo, tgChat } = g
    if (certNo && !g.certRevokedAt && typeof tgChat === 'number')
      after(async () => {
        await guvohnomaOchir(tgChat, certNo)
        await xabarBer(tgChat, `${certNo}-raqamli guvohnomangiz bekor qilindi. Savolingiz bo‘lsa, shu yerga yozing.`)
      })
    if (kind.slug === 'officers') revalidatePath('/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi', 'page')
    refresh()
    return { ok: true, message: 'O‘chirildi' }
  } catch {
    return { ok: false, message: 'O‘chirib bo‘lmadi.' }
  }
}

/** A’zolik bosqichi (A’zo → Faol → Tashabbuskor → Peshqadam): guvohnoma shu bosqich rangida chiqadi, raqami o‘zgarmaydi. Faqat administrator. */
export async function setMemberLevel(id: number, level: string): Promise<R> {
  if (!isId(id) || !isDaraja(level)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (user?.role !== 'admin') return { ok: false, message: await ruxsatYoq('A’zolik bosqichini faqat administrator o‘zgartiradi.') }
  try {
    // anketa yig‘ish yoqilgan bo‘lsa, yuqori bosqich anketasiz berilmaydi
    const hozir = (await (await getPayloadClient()).findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true }))?.level
    if (yuqoriBosqichlar(hozir).some((d) => d.v === level) && (await anketaYoqilgan()) && !anketaYetarli(await anketaOl(id), level)) return { ok: false, message: `A’zo “${darajaNomi(level)}” bosqichi uchun anketani hali to‘ldirmagan. Bosqich arizasi ma’qullansa, anketa unga o‘zi yuboriladi.` }
    // shu bosqich allaqachon berilgan bo‘lsa, guvohnoma qayta yuborilmaydi (tugma ikki marta bosilganda ham)
    const r = await birmaBir(() => bosqichQoy(id, level))
    if (!r) return { ok: false, message: `A’zo allaqachon shu bosqichda: ${darajaNomi(level)}` }
    await qayd('memberships', id, `Bosqich berildi: ${darajaNomi(level)}`)
    for (const q of r.arizalar) {
      await qayd('level-requests', q, `Bosqich berildi: ${darajaNomi(level)}`, 'Ariza o‘zi yopildi')
      after(() => guruhdaBelgila([`bosqich:${q}`, `bosqich:${q}:javob`], `Bosqich berildi: ${darajaNomi(level)}`))
    }
    after(() => guvohnomaYubor(id, `A’zolik bosqichingiz: ${darajaNomi(level)}. Yangilangan guvohnomangizni yuboramiz.`))
    refresh()
    return { ok: true, message: `Bosqich berildi: ${darajaNomi(level)}. Guvohnoma a’zoga yuborilmoqda${r.arizalar.length ? ', ochiq arizasi yopildi' : ''}` }
  } catch {
    return { ok: false, message: 'Bosqichni o‘zgartirib bo‘lmadi.' }
  }
}

/** Surat yuklash cheklovini olish: odam yana surat qo‘ya oladi */
export async function suratRuxsat(id: number): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (!(await staff())) return { ok: false, message: await ruxsatYoq() }
  const m = await (await getPayloadClient()).findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (typeof m?.tgChat !== 'number') return { ok: false, message: 'Bu guvohnomaga Telegram hisobi bog‘lanmagan.' }
  await cheklovOl(m.tgChat)
  await qayd('memberships', id, 'Surat yuklash cheklovi olindi')
  refresh()
  return { ok: true, message: 'Cheklov olindi, endi surat yuklash mumkin' }
}

/** Talabga mos bo‘lmagan surat olib tashlanadi: guvohnoma suratsiz qoladi, a’zoga yangi surat yuklash havolasi boradi */
export async function suratniRadEt(id: number, /** xodim ko‘rib turgan surat: a’zo shu orada yangisini qo‘ygan bo‘lsa, unga tegilmaydi */ korilgan: number): Promise<R> {
  if (!isId(id) || !isId(korilgan)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (!user) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()
  try {
    const eski = await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true })
    if (typeof eski.photo !== 'number') return { ok: false, message: 'Bu guvohnomada surat yo‘q.' }
    // qator qulflab yangilanadi: shu paytda guvohnoma bekor qilinsa yoki bosqich berilsa, eskisiga qaytib qolmaydi
    if (!(await qulfdaYangila('memberships', id, { photo: null }, sql`"photo_id" = ${korilgan}`))) return { ok: false, message: 'A’zo shu orada suratini almashtirgan yoki u allaqachon olib tashlangan. Yangi holatini ko‘ring.' }
    // fayl saqlanadi: shu surat qayta yuklansa, tanib olinadi (surat-cheklov.ts)
    await qayd('memberships', id, OLIB_TASHLANDI, `Talabga mos emas. ${avvalgiSurat(korilgan)}`)
    const suhbat = eski.tgChat
    const chek = typeof suhbat === 'number' ? await radQayd(suhbat) : null
    if (typeof suhbat === 'number')
      after(() =>
        xabarBer(
          suhbat,
          chek?.yopiq ? `Guvohnomangizdagi surat talabga mos kelmagani uchun olib tashlandi.\n\n${YOPIQ}` : `Guvohnomangizdagi surat hujjat talabiga mos emas, shu sababli olib tashlandi. Guvohnomangiz amal qiladi, lekin hozircha suratsiz.\n\nYangi suratni guvohnoma sahifangizda yuklang: ${SITE}/uz/guvohnoma/${eski.certToken}\n\nTalab: 3×4 hujjat surati, fon oq, yuz to‘g‘ridan va yirik tushgan bo‘lsin.\n\n${chek && chek.soni >= 2 ? 'Bu ikkinchi holat. Talabga mos bo‘lmagan surat yana qo‘yilsa, surat yuklash imkoniyati cheklanadi.' : 'Olib tashlangan suratni qayta yuklamang: bunday holda surat qo‘yish imkoniyati cheklanadi.'}`,
        ),
      )
    refresh()
    return { ok: true, message: typeof suhbat === 'number' ? 'Surat olib tashlandi, a’zoga xabar yuborildi' : 'Surat olib tashlandi. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering' }
  } catch (e) {
    logError('surat', e)
    return { ok: false, message: 'Suratni olib tashlab bo‘lmadi.' }
  }
}

/**
 * Guvohnomani bekor qilish yoki tiklash: QR tekshiruvida darhol ko‘rinadi, bekor qilingani egasining botidan ham olib tashlanadi.
 * `qayta` — ma’lumoti xato bo‘lgani uchun bekor qilinadi: egasi arizani qayta to‘ldirib, yangisini darhol oladi.
 */
export async function setCertRevoked(id: number, bekor: boolean, qayta = false): Promise<R> {
  if (!isId(id) || typeof bekor !== 'boolean' || typeof qayta !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const user = await staff()
  if (!user) return { ok: false, message: await ruxsatYoq() }
  const payload = await getPayloadClient()
  try {
    const m = await birmaBir(async () => {
      if (!bekor) {
        const yangi = await boshqaAmaldagi(payload, await payload.findByID({ collection: 'memberships', id, depth: 0, overrideAccess: true }))
        if (yangi) return `Bu odamda amaldagi guvohnoma bor: ${yangi.certNo}. Bitta odamda ikkita guvohnoma bo‘lmaydi.`
      }
      return payload.update({ collection: 'memberships', id, data: { certRevokedAt: bekor ? new Date().toISOString() : null, certReissue: bekor && qayta }, depth: 0, overrideAccess: true })
    })
    if (typeof m === 'string') return { ok: false, message: m }
    if (!bekor && typeof m.tgChat === 'number') {
      await azolikMuddatiniMosla(m.tgChat)
      // bot bloklangani uchun butunlay yopilgan bo‘lsa, xodimning tiklashi uni yana bitta imkoniyatga qaytaradi
      await (await drizzle()).execute(sql`UPDATE "tg_chats" SET "blok_soni" = 1 WHERE "id" = ${m.tgChat} AND "blok_soni" >= 2`)
    }
    await qayd('memberships', id, bekor ? 'Guvohnoma bekor qilindi' : 'Guvohnoma tiklandi', bekor && qayta ? 'Ma’lumoti xato: qayta to‘ldirishga ruxsat berildi' : undefined)
    const suhbat = typeof m.tgChat === 'number' ? m.tgChat : null
    if (suhbat && m.certNo) {
      const raqam = m.certNo
      after(async () => {
        if (!bekor) return void (await guvohnomaYubor(id, 'Guvohnomangiz qayta tiklandi.'))
        await guvohnomaOchir(suhbat, raqam)
        await (qayta
          ? xabarBer(suhbat, `${raqam}-raqamli guvohnomangiz bekor qilindi. Siz yangi guvohnoma olishingiz mumkin.\n\nBuning uchun arizani qayta to‘ldiring, ma’lumotlaringizni to‘g‘ri yozing va shu Telegram hisobingizni tasdiqlang. Yangi guvohnomangiz shu yerga keladi.\n\nAriza: ${SITE}/uz/boglanish/azo-bolish`)
          : xabarBer(suhbat, `${raqam}-raqamli guvohnomangiz bekor qilindi. Savolingiz bo‘lsa, shu yerga yozing.`))
      })
    }
    refresh()
    const xabar = suhbat ? '. A’zoga xabar yuborildi, guvohnoma botdan olib tashlanmoqda' : '. A’zoda Telegram yo‘q, unga o‘zingiz xabar bering'
    return { ok: true, message: bekor ? `Guvohnoma bekor qilindi${xabar}` : 'Guvohnoma tiklandi' }
  } catch {
    return { ok: false, message: 'Amalni bajarib bo‘lmadi.' }
  }
}
