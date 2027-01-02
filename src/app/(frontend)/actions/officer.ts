'use server'

import { sql } from '@payloadcms/db-postgres'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { FUQAROLIK, type Fuqarolik, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { KURSLAR, talimTogri, toliqNom, YONALISHLAR, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, KAFEDRA, KAFEDRA_MATNI, fakultetTogri, isLavozim, lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, sanaTogri, yosh, saylanganXatosi, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { fakultetAniqla, oxshashMatni } from '@/lib/guvohnoma/nom-mos'
import { amaldagiYetakchi, kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { azolikBer } from '@/lib/guvohnoma/rahbar-azolik'
import { takrorTop } from '@/lib/guvohnoma/takror'
import { yangiKod, yangiToken } from '@/lib/guvohnoma/raqam'
import { suratIzi } from '@/lib/guvohnoma/surat-izi'
import { cheklovXatosi } from '@/lib/guvohnoma/surat-cheklov'
import { ISM, ismJoriy, SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { yaqinIsm } from '@/lib/yetakchi/malumot'
import { koordinatorligi, koordinatormi } from '@/lib/yetakchi/bitta'
import { tayyorFakultetlar } from '@/lib/yetakchi/fakultet'
import { arizaTasdiqla } from '@/lib/yetakchi/orin'
import { takrorOtkaz, takrorYop } from '@/lib/yetakchi/takror-ariza'
import { isJins } from '@/lib/shaxs'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { tugJoyOqi } from '@/lib/tug-joy'
import { telefonNorm } from '@/lib/telefon'
import { botYoqilgan } from '@/lib/tgchat/api'
import { boshqaYetakchi, koordinatorQabulMatni, xabarOldi, yetakchiEmasXabari } from '@/lib/tgchat/faoliyat'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { hozirSora } from '@/lib/tgchat/tugilgan-sana'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'

export type OfficerField = 'post' | 'direction' | 'faculty' | 'major' | 'course' | 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'birthRegion' | 'gender' | 'citizenship' | 'phone' | 'email' | 'place' | 'appointedAt' | 'telegram' | 'photo' | 'agree' | 'consent'
export type OfficerState = { ok: boolean; message: string; errors?: Partial<Record<OfficerField, string>>; token?: string }

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
const nomJoriy = (s: string) => (s.length > FAKULTET_MAX ? s : toJoriyAlifbo(s))
const BELGILANGAN = 'Iltimos, belgilangan maydonlarni tekshiring.'

/** Yoshlar yetakchisi yoki koordinator guvohnomasiga ariza. Guvohnoma faqat tasdiqlangach beriladi. */
export async function submitOfficer(fd: FormData): Promise<OfficerState> {
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }

  const post = str(fd.get('post'))
  // hududiy koordinator guvohnomasini Kengash o‘zi beradi: ariza orqali so‘ralmaydi
  if (!isLavozim(post) || post === 'hududiy') return { ok: false, errors: { post: 'Faoliyat turingizni tanlang.' }, message: BELGILANGAN }
  const L = lavozim(post)
  const [familiya, ism, otasi, phone, email, place, talim, course, appointedAt] = ['lastName', 'firstName', 'patronymic', 'phone', 'email', 'place', 'major', 'course', 'appointedAt'].map((k) => str(fd.get(k)))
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
  const birthDate = str(fd.get('birthDate'))
  const yoshi = sanaTogri(birthDate) ? yosh(birthDate, bugun) : -1
  if (yoshi < 0) errors.birthDate = 'Tug‘ilgan sanangizni to‘liq kiriting.'
  else if (yoshi < 14) errors.birthDate = 'Yetakchi va koordinatorlar Ittifoq a’zosi bo‘ladi, a’zolik esa 14 yoshdan boshlanadi (Ustavning 4.2-bandi).'
  const tugJoy = tugJoyOqi(str(fd.get('birthRegion')), str(fd.get('birthDistrict')))
  if ('xato' in tugJoy) errors.birthRegion = tugJoy.xato
  if (!isJins(gender)) errors.gender = 'Jinsingizni tanlang.'
  if (!FUQAROLIK.some((f) => f.v === citizenship)) errors.citizenship = 'Fuqaroligingizni tanlang.'
  const tg = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken')), true).catch(() => null) : null
  if (botYoqilgan() && !tg) errors.telegram = fd.get('tgToken') ? 'Tasdiq muddati tugagan yoki ariza allaqachon yuborilgan. Botni tekshiring: javob kelgan bo‘lishi mumkin. Kelmagan bo‘lsa, hisobingizni qaytadan tasdiqlang.' : 'Telegram hisobingiz tasdiqlanmagan. Botni oching va undan kelgan 6 xonali kodni kiriting.'
  const phoneNorm = telefonNorm(phone) ?? ''
  if (!phoneNorm) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160) errors.email = 'Elektron pochta manzilini to‘g‘ri kiriting.'
  if (!(await kengashOttlari()).includes(place)) errors.place = 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.'

  // yo‘nalish: ro‘yxatdan yoki “Boshqa” (nomi yoziladi); fakultet nomi yoziladi, ta’lim yo‘nalishi va kurs faqat koordinatordan so‘raladi
  const koordinator = post !== 'yetakchi'
  const yonalishli = post === 'yonalish' || post === 'fakyonalish'
  const fakultetli = post === 'fakultet' || post === 'fakyonalish'
  const tanlangan = str(fd.get('direction'))
  const asosiy = (YONALISHLAR as readonly string[]).includes(tanlangan)
  const direction = !yonalishli ? '' : asosiy ? tanlangan : tanlangan === 'boshqa' ? yonalishNomi(nomJoriy(str(fd.get('directionOther')))) : ''
  if (yonalishli && !asosiy && !fakultetTogri(direction)) errors.direction = tanlangan === 'boshqa' ? `Yo‘nalish nomini lotin yozuvida, nuqta va havolasiz kiriting (${FAKULTET_MAX} belgigacha).` : 'Yo‘nalishingizni tanlang.'
  const fakXom = nomJoriy(str(fd.get('faculty')) === 'boshqa' ? str(fd.get('facultyOther')) : str(fd.get('faculty')))
  const fak = fakultetli && fakXom ? fakultetAniqla(fakXom, await tayyorFakultetlar(place), fd.get('facultyAniq') === 'on') : { nom: '' }
  const faculty = 'nom' in fak ? fak.nom : ''
  if (fakultetli && KAFEDRA.test(fakXom)) errors.faculty = KAFEDRA_MATNI
  else if ('oxshash' in fak) errors.faculty = oxshashMatni(fak.oxshash)
  else if (fakultetli && !fakultetTogri(faculty)) errors.faculty = `Fakultet nomini lotin yozuvida, nuqta va havolasiz kiriting (${FAKULTET_MAX} belgigacha).`
  const major = talim.length > 100 ? talim : toJoriyAlifbo(talim)
  if (koordinator && !talimTogri(major)) errors.major = 'Ta’lim yo‘nalishi nomini lotin yozuvida, nuqta va havolasiz to‘liq kiriting (100 belgigacha).'
  if (koordinator && !KURSLAR.some((k) => k.l.includes(course))) errors.course = 'Kursingizni ro‘yxatdan tanlang.'
  const unit = [direction, faculty].filter(Boolean).join(', ')

  if (!sanaTogri(appointedAt)) errors.appointedAt = `${L.sana}ni to‘liq kiriting.`
  else {
    const x = saylanganXatosi(post, appointedAt, bugun)
    if (x) errors.appointedAt = x
  }
  if (!(photo instanceof File) || !photo.size) errors.photo = 'Suratingizni yuklang.'
  else if (photo.size > SURAT_MAX) errors.photo = 'Surat hajmi 8 MB dan oshmasin.'
  else {
    const belgi = suratTasdiqXatosi(fd)
    if (belgi) errors.photo = belgi
  }
  if (fd.get('agree') !== 'on') errors.agree = 'Ustav bilan tanishganingizni tasdiqlang.'
  if (fd.get('consent') !== 'on') errors.consent = 'Shaxsiy ma’lumotlaringizni qayta ishlashga rozilik bildiring.'
  if (Object.keys(errors).length || !isJins(gender) || 'xato' in tugJoy) return { ok: false, errors, message: BELGILANGAN }

  if (rateLimited(clientIp(await headers()), 'yetakchi')) return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  const obuna = tg ? await obunaXatosi(tg.chat, 'ariza') : null
  if (obuna) return { ok: false, errors: { telegram: obuna }, message: BELGILANGAN }
  if (koordinatormi(post)) {
    // bir vaqtda bitta koordinatorlik: o‘rni o‘zgargan odam qayta ariza bermaydi, yetakchisi uni kabinetida almashtiradi
    const k = { chat: tg?.chat.id ?? null, phone: phoneNorm }
    const BOSHQA_HISOB = 'Bu raqam boshqa Telegram hisobi orqali koordinatorlik bilan bog‘langan. O‘sha hisobingizdan foydalaning yoki botga yozing.'
    const kutmoqda = await koordinatorligi(k, 'kutmoqda')
    if (kutmoqda) return { ok: false, errors: kutmoqda.ozi ? { telegram: `Sizda koordinatorlikka ariza bor: ${kutmoqda.unit}. Bir vaqtda bitta koordinatorlikka ariza beriladi. Ma’lumotni o‘zgartirish kerak bo‘lsa, yoshlar yetakchingizga yozing, u arizangizni o‘zi tuzatadi.` } : { phone: BOSHQA_HISOB }, message: BELGILANGAN }
    const amalda = await koordinatorligi(k, 'amalda', { kun: uzaytirishKuni() })
    if (amalda) return { ok: false, errors: amalda.ozi ? { telegram: `Siz allaqachon koordinatorsiz: ${amalda.certNo}, ${amalda.unit}. Bir vaqtda bitta koordinatorlik mumkin. Yo‘nalishingiz yoki fakultetingiz o‘zgargan bo‘lsa, yoshlar yetakchingizga yozing, u guvohnomangizni o‘zi yangilaydi.` } : { phone: BOSHQA_HISOB }, message: BELGILANGAN }
  } else if (tg) {
    // bitta odamga bir faoliyat turi bo‘yicha bitta ariza va bitta amaldagi guvohnoma; muddati tugashiga bir oy qolsa, yangisi olinadi
    const bor = (await (await getPayload({ config })).find({ collection: 'officers', where: { and: [{ tgChat: { equals: tg.chat.id } }, { post: { equals: post } }, { status: { in: ['yangi', 'tavsiya', 'qabul'] } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs
    if (bor.some((o) => o.status !== 'qabul')) return { ok: false, errors: { telegram: 'Bu Telegram hisobi bilan shu faoliyat turiga ariza berilgan. Natija botga keladi.' }, message: BELGILANGAN }
    const amalda = bor.find((o) => guvohnomaHolati(o, uzaytirishKuni()) === 'haqiqiy')
    if (amalda) return { ok: false, errors: { telegram: `Sizda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${amalda.certNo}. Ma’lumoti o‘zgargan bo‘lsa, botga yozing.` }, message: BELGILANGAN }
  }
  // a’zolik guvohnomasi ham shu hisobga beriladi: hisob boshqa a’zoniki bo‘lsa, ariza qabul qilinmaydi
  if (tg && (await takrorTop(await getPayload({ config }), { lastName, firstName, birthDate, phone: tg.chat.phone || phoneNorm }, tg.chat.id))?.tur === 'band') return { ok: false, errors: { telegram: 'Bu Telegram hisobi bilan boshqa shaxsga a’zolik guvohnomasi berilgan. Arizani o‘z Telegram hisobingiz orqali yuboring.' }, message: BELGILANGAN }
  if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const r = await navbatda(() => suratTayyorla(photo as File), 'surat')
  if ('xato' in r) return { ok: false, errors: { photo: r.xato }, message: BELGILANGAN }
  const { surat } = r
  const iz = await suratIzi(surat, Buffer.from(await (photo as File).arrayBuffer()))
  const chek = tg && (await cheklovXatosi(tg.chat.id, iz, true))
  if (chek) return { ok: false, errors: { photo: chek }, message: BELGILANGAN }
  if (tg && !(await tg.ishlat().catch(() => false))) return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: BELGILANGAN }

  const payload = await getPayload({ config })
  let suratId: number | undefined
  try {
    const name = [lastName, firstName, patronymic].filter(Boolean).join(' ')
    // OTTda amaldagi yetakchi bo‘lmasa, ariza to‘g‘ridan to‘g‘ri Kengashga boradi
    const yetakchi = YETAKCHI_KORADI.includes(post) ? await amaldagiYetakchi(place) : null
    // saytda ko‘rsatilgan yetakchi boshqa odam: ariza Kengash navbatiga tushmaydi, arizachi botda faoliyat turini tanlaydi
    const saytdagi = post === 'yetakchi' && tg ? await boshqaYetakchi(place, name) : null
    // ism yaqin yozilgan bo‘lsa, bir odam bo‘lishi mumkin: qarorni xodim qabul qiladi
    const boshqa = saytdagi && !yaqinIsm(saytdagi, name) ? saytdagi : null
    const s = await payload.create({ collection: 'membership-photos', data: { iz }, file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length }, overrideAccess: true })
    suratId = s.id
    const token = yangiToken()
    const ariza = await payload.create({
      collection: 'officers',
      data: {
        status: boshqa ? 'rad' : yetakchi ? 'tavsiya' : 'yangi',
        note: boshqa ? `Avtomatik javob berildi: bu OTT yetakchisi boshqa odam, ${boshqa}.` : undefined,
        post,
        name,
        lastName,
        firstName,
        patronymic: patronymic || undefined,
        birthDate,
        ...tugJoy,
        gender,
        citizenship,
        phone: phoneNorm,
        email,
        place,
        unit: unit || undefined,
        direction: direction || undefined,
        faculty: faculty || undefined,
        major: koordinator ? major : undefined,
        course: koordinator ? course : undefined,
        appointedAt,
        publish: koordinator,
        photo: suratId,
        tgChat: tg?.chat.id,
        certToken: token,
        certCode: yangiKod(),
      },
      overrideAccess: true,
    })
    after(async () => {
      // avval a’zolik guvohnomasi: koordinator yoki yetakchi guvohnomasi undan keyin beriladi
      const azolik = await azolikBer(ariza.id).catch((e) => (logError('rahbar-azolik', e), null))
      // botni bir marta bloklagan: qoida botda aytiladi va rozilik shu yerda olinadi
      if (azolik === 'ogohlantirish' && tg) await hozirSora(tg.chat.id)
      if (boshqa) return yetakchiEmasXabari(ariza.id)
      if (koordinator) await xabarOldi(ariza.id).catch((e) => logError('telegram-kutayotganlar', e))
      if (tg)
        await xabarBer(
          tg.chat.id,
          koordinator
            ? koordinatorQabulMatni({ post, place, direction, faculty }, yetakchi, `${SITE}/uz/guvohnoma/${token}`)
            : `Arizangiz qabul qilindi: ${L.t.toLowerCase()} guvohnomasi. Uni Kengash ko‘rib chiqadi.\n\nAriza holati: ${SITE}/uz/guvohnoma/${token}\n\nHavola shaxsiy, uni boshqalarga bermang.`,
        )
      if (typeof yetakchi?.tgChat === 'number') await xabarBer(yetakchi.tgChat, `Koordinatorlikka yangi ariza: ${name}. ${toliqNom({ post, place, direction, faculty })}.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi`)
    })
    return { ok: true, token, message: 'Arizangiz qabul qilindi.' }
  } catch (err) {
    logError('yetakchi-ariza', err)
    await tg?.qaytar()
    if (suratId) await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** Arizada tanlangan OTTning tayyor fakultetlar ro‘yxati (saytda ham ochiq ko‘rinadi) */
export async function fakultetRoyxati(place: string): Promise<string[]> {
  if (typeof place !== 'string' || place.length > 200 || rateLimited(clientIp(await headers()), 'telegram')) return []
  return tayyorFakultetlar(place).catch((e) => (logError('fakultetlar', e), []))
}

/** Amaldagi koordinatorning yangi arizasidagi ma’lumot uning guvohnomasiga o‘tadi, ariza yopiladi */
export async function takrorArizaOtkaz(id: number): Promise<{ ok: boolean; message: string }> {
  if (!Number.isSafeInteger(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring: bu amal faqat amaldagi yoshlar yetakchisiga ruxsat etilgan.' }
    if (rateLimited(String(y.id), 'yetakchi-tahrir')) return { ok: false, message: 'Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.' }
    return await takrorOtkaz(y, id, after)
  } catch (err) {
    logError('takror-ariza', err)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}

/** OTT yetakchisi o‘z koordinatorining arizasini tasdiqlaydi yoki rad etadi. Yakuniy qarorni administrator qabul qiladi. */
export async function koordinatorJavob(id: number, ha: boolean, sababIn = ''): Promise<{ ok: boolean; message: string }> {
  const sabab = ha || typeof sababIn !== 'string' ? '' : sababIn.replace(/\s+/g, ' ').trim().slice(0, 300)
  if (!Number.isSafeInteger(id) || typeof ha !== 'boolean') return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  if (!ha && sabab.length < 5) return { ok: false, message: 'Rad etish sababini yozing: u arizachiga yuboriladi.' }
  try {
    const y = await sessiyaYetakchisi()
    if (!y) return { ok: false, message: 'Kabinetga qayta kiring: bu amal faqat amaldagi yoshlar yetakchisiga ruxsat etilgan.' }
    if (ha) return await arizaTasdiqla(y, id, after)
    // koordinatorning ortiqcha arizasi Kengashga bormaydi, shu yerda yopiladi
    const t = await takrorYop(y, id, after)
    if (t) return t
    // bitta amal: shu payt administrator qaror qilib ulgurgan bo‘lsa, uning qarori o‘zgarmaydi
    const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'rad', "leader_review" = 'yoq', "leader_note" = ${sabab || null}, "leader_review_at" = now(), "updated_at" = now()
      WHERE "id" = ${id} AND "status" = 'tavsiya' AND "place" = ${y.place} AND "post" IN ('fakultet', 'yonalish', 'fakyonalish') AND "cert_no" IS NULL RETURNING "id", "tg_chat_id" AS chat, COALESCE("unit", '') AS unit`)
    const o = r.rows[0] as { chat: number | null; unit: string } | undefined
    if (!o) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
    // yetakchining rad javobi yakuniy: ariza Kengash navbatiga tushmaydi, sababi arizachining o‘ziga boradi
    await (await drizzle()).execute(sql`INSERT INTO "xodim_jurnali" ("tur", "yozuv", "amal", "izoh", "kim", "updated_at", "created_at") VALUES ('officers', ${id}, 'Yetakchi arizani rad etdi', ${sabab}, ${`Yetakchi: ${y.name}`}, now(), now())`)
    const { chat, unit } = o
    if (chat) after(() => xabarBer(chat, `Koordinatorlikka arizangizni oliy ta’lim tashkilotingizning yoshlar yetakchisi rad etdi${unit ? `: ${unit}` : ''}.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nMa’lumotni to‘g‘rilab, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`))
    return { ok: true, message: chat ? 'Ariza rad etildi, sababi arizachiga yuborildi.' : 'Ariza rad etildi.' }
  } catch (err) {
    logError('yetakchi-javob', err)
    return { ok: false, message: 'Amalni bajarib bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
