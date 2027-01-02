'use server'

import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { FUQAROLIK, type Fuqarolik } from '@/lib/guvohnoma/daraja'
import { birOdam } from '@/lib/guvohnoma/shaxs-kaliti'
import { bugunSana, sanaTogri, yoshXatosi } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { saylanganMuddati } from '@/lib/guvohnoma/saylangan'
import { ISM, ismJoriy, SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { cheklovXatosi } from '@/lib/guvohnoma/surat-cheklov'
import { oxshashSuratlar, suratIzi } from '@/lib/guvohnoma/surat-izi'
import { tahrirXabari } from '@/lib/guvohnoma/tahrir'
import { ozgarishlar, shaxsFarqi } from '@/lib/guvohnoma/tahrir-matn'
import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { birmaBir, ROYXATSIZ, takrorTop, TUZATISH, yangiGuvohnoma, yangila } from '@/lib/guvohnoma/takror'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { logError } from '@/lib/log-error'
import { joyOqi } from '@/lib/joy'
import { isJins } from '@/lib/shaxs'
import { tugJoyOqi } from '@/lib/tug-joy'
import { telefonNorm } from '@/lib/telefon'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { obunaXatosi } from '@/lib/tgchat/obuna'
import { BLOK_ESLATMA, BLOK_OGOH, BLOK_RAD } from '@/lib/tgchat/blok-matn'
import { azomi, tasdiqlangan } from '@/lib/tgchat/tasdiq'
import config from '@/payload.config'

export type MemberField = 'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'birthRegion' | 'gender' | 'citizenship' | 'phone' | 'email' | 'place' | 'telegram' | 'photo' | 'agree' | 'consent' | 'blok'
export type MemberState = {
  ok: boolean
  message: string
  errors?: Partial<Record<MemberField, string>>
  /** a’zoning shaxsiy sahifasi kaliti: /guvohnoma/{token} */
  token?: string
}

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')

/** “A’zo bo‘lish” shaklini qabul qiladi (Ustav, 4.1–4.2-bandlar) va a’zolik guvohnomasini darhol beradi */
export async function submitMembership(fd: FormData): Promise<MemberState> {
  // botlar uchun yashirin maydon
  if (str(fd.get('website'))) return { ok: true, message: 'Arizangiz qabul qilindi.' }

  // o‘ g‘ va tutuq belgisi har xil yozilgan bo‘lsa ham, bitta shaklda saqlanadi
  const lastName = ismShakli(ismJoriy(str(fd.get('lastName'))))
  const firstName = ismShakli(ismJoriy(str(fd.get('firstName'))))
  const otasi = str(fd.get('patronymic'))
  const birthDate = str(fd.get('birthDate'))
  const citizenship = str(fd.get('citizenship')) as Fuqarolik
  const phone = str(fd.get('phone'))
  const email = str(fd.get('email'))
  const gender = str(fd.get('gender'))
  // “o‘g‘li” yoki “qizi” jinsiga qarab bir marta qo‘shiladi, odam yozgan-yozmaganidan qat’i nazar
  const ota = otaIsmi(otasi.slice(0, 60), isJins(gender) ? gender : null)
  const patronymic = ota.nom
  const photo = fd.get('photo')
  const bugun = bugunSana()

  const errors: MemberState['errors'] = {}
  if (!ISM.test(lastName)) errors.lastName = 'Familiyangizni lotin yozuvida kiriting.'
  if (!ISM.test(firstName)) errors.firstName = 'Ismingizni lotin yozuvida kiriting.'
  else if (ornAlmashgan(lastName, firstName)) errors.firstName = 'Ism va familiya o‘rni almashgan ko‘rinadi. Tekshirib, to‘g‘rilang.'
  if (!ISM.test(otasi) || !ISM.test(patronymic)) errors.patronymic = 'Otangizning ismini lotin yozuvida kiriting.'
  else if (ota.xato) errors.patronymic = ota.xato
  if (!sanaTogri(birthDate)) errors.birthDate = 'Tug‘ilgan sanangizni to‘liq kiriting.'
  const tugJoy = tugJoyOqi(str(fd.get('birthRegion')), str(fd.get('birthDistrict')))
  if ('xato' in tugJoy) errors.birthRegion = tugJoy.xato
  if (!FUQAROLIK.some((f) => f.v === citizenship)) errors.citizenship = 'Fuqaroligingizni tanlang.'
  // yagona shakl: +998901234567 (takror tekshiruvi va saqlash uchun)
  // raqam Telegramdan olinadi (hisob egasiniki ekani tasdiqlangan); bot ulanmagan bo‘lsa, shaklda yoziladi
  const tgTasdiq = botYoqilgan() ? await tasdiqlangan(str(fd.get('tgToken')), true).catch(() => null) : null
  const phoneNorm = tgTasdiq?.chat.phone || telefonNorm(phone) || ''
  if (!errors.birthDate) {
    const x = yoshXatosi(birthDate, bugun, !!(await saylanganMuddati(tgTasdiq?.chat.id, { lastName, firstName })))
    if (x) errors.birthDate = x
  }
  if (!phoneNorm && !botYoqilgan()) errors.phone = 'Telefon raqamini to‘g‘ri kiriting, masalan: +998 90 123 45 67.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 160)
    errors.email = 'Elektron pochta manzilini to‘g‘ri kiriting.'
  const j = await joyOqi(fd)
  if ('xato' in j) errors.place = j.xato
  if (!isJins(gender)) errors.gender = 'Jinsingizni tanlang.'
  // bot ulangan bo‘lsa, Telegram tasdig‘i majburiy: guvohnoma darhol berilgani uchun soxta arizalarni cheklaydi
  if (botYoqilgan() && !tgTasdiq) errors.telegram = fd.get('tgToken') ? 'Tasdiq muddati tugagan yoki ariza allaqachon yuborilgan. Botni tekshiring: javob kelgan bo‘lishi mumkin. Kelmagan bo‘lsa, hisobingizni qaytadan tasdiqlang.' : 'Telegram hisobingiz tasdiqlanmagan. Botni oching va undan kelgan 6 xonali kodni kiriting.'
  // bot bloklangani uchun guvohnomasi bekor qilingan odam: birinchisida ogohlantiriladi, ikkinchisida guvohnoma qayta berilmaydi
  const blok = tgTasdiq?.chat.blokSoni ?? 0
  if (tgTasdiq && blok >= 2) errors.blok = BLOK_RAD
  else if (tgTasdiq?.chat.blocked) errors.telegram = 'Siz botni bloklagansiz, guvohnoma yetib bormaydi. Botni blokdan chiqarib, Telegram hisobingizni qayta tasdiqlang.'
  else if (tgTasdiq && blok && fd.get('blokOk') !== 'on' && !(await azomi(tgTasdiq.chat.id))) errors.blok = BLOK_OGOH
  if (fd.get('agree') !== 'on') errors.agree = 'Ustav bilan tanishganingizni tasdiqlang.'
  if (fd.get('consent') !== 'on') errors.consent = 'Shaxsiy ma’lumotlaringizni qayta ishlashga rozilik bildiring.'

  let surat: Buffer | null = null
  let iz = ''
  if (fd.get('suratli') === 'ha') {
    if (!(photo instanceof File) || !photo.size) errors.photo = 'Suratingizni yuklang yoki suratsiz guvohnomani tanlang.'
    else if (photo.size > SURAT_MAX) errors.photo = 'Surat hajmi 8 MB dan oshmasin.'
    else {
      const belgi = suratTasdiqXatosi(fd)
      if (belgi) errors.photo = belgi
    }
  }
  if (Object.keys(errors).length || 'xato' in j || 'xato' in tugJoy || !isJins(gender)) return { ok: false, errors, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  // faqat to‘g‘ri to‘ldirilgan ariza hisobga olinadi: xatoni tuzatayotgan odam bloklanib qolmasin
  if (rateLimited(clientIp(await headers()), 'membership'))
    return { ok: false, message: 'Yuborish urinishlari soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  // Telegramga so‘rov faqat to‘g‘ri to‘ldirilgan arizada ketadi
  if (tgTasdiq) {
    const x = await obunaXatosi(tgTasdiq.chat, 'ariza')
    if (x) return { ok: false, errors: { telegram: x }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  }
  if (fd.get('suratli') === 'ha') {
    // navbatdagi har bir surat xotirada turadi — ko‘payib ketsa, keyinroq yuborish so‘raladi
    if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
    const r = await navbatda(async () => {
      const s = await suratTayyorla(photo as File)
      if (!('xato' in s)) iz = await suratIzi(s.surat, Buffer.from(await (photo as File).arrayBuffer()))
      return s
    }, 'surat')
    if ('xato' in r) return { ok: false, errors: { photo: r.xato }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
    surat = r.surat
    const chek = tgTasdiq && (await cheklovXatosi(tgTasdiq.chat.id, iz))
    if (chek) return { ok: false, errors: { photo: `${chek} Arizani suratsiz ham yuborishingiz mumkin.` }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  }

  // Telegram hisobi boshqa odamniki bo‘lsa, tasdiq sarflanmasdan aytiladi: a’zo o‘z hisobi bilan davom etadi
  const shaxs = { lastName, firstName, birthDate, phone: phoneNorm }
  const BAND = { ok: false, errors: { telegram: 'Bu Telegram hisobi bilan boshqa shaxsga guvohnoma berilgan. Har bir a’zo arizani o‘z Telegram hisobi orqali yuboradi.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }
  if (tgTasdiq && (await takrorTop(await getPayload({ config }), shaxs, tgTasdiq.chat.id))?.tur === 'band') return BAND

  // tasdiq arizadan oldin ishlatib qo‘yiladi: bitta tasdiq bilan ikkita ariza o‘tmaydi
  if (tgTasdiq && !(await tgTasdiq.ishlat().catch(() => false)))
    return { ok: false, errors: { telegram: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }, message: 'Iltimos, belgilangan maydonlarni tekshiring.' }

  let suratId: number | undefined
  try {
    const payload = await getPayload({ config })
    if (surat) {
      const s = await payload.create({
        collection: 'membership-photos',
        data: { iz },
        file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length },
        overrideAccess: true,
      })
      suratId = s.id
    }
    const malumot = {
      name: [lastName, firstName, patronymic].filter(Boolean).join(' '),
      lastName,
      firstName,
      patronymic: patronymic || undefined,
      birthDate,
      birthYear: Number(birthDate.slice(0, 4)),
      ...tugJoy,
      citizenship,
      phone: phoneNorm,
      email,
      ...j.joy,
      gender,
      photo: suratId,
      tgChat: tgTasdiq?.chat.id,
    }
    return await birmaBir(async (): Promise<MemberState> => {
      // o‘xshash surat ham navbat ichida qidiriladi: bir vaqtda yuborilgan ikki ariza bir-birini ko‘rmay qolmasin
      const takror = await takrorTop(payload, shaxs, tgTasdiq?.chat.id, iz ? await oxshashSuratlar(payload, iz, suratId) : [])
      const { royxatsiz } = j
      const farq = takror?.tur === 'yangilash' ? shaxsFarqi(takror.m, malumot) : ''
      if (takror?.tur === 'yangilash' && !royxatsiz && !farq) {
        const eski = takror.m
        const { id, certToken } = eski
        await yangila(payload, eski, malumot)
        after(() => tahrirXabari({ id, certNo: eski.certNo, tgChat: tgTasdiq?.chat.id }, ozgarishlar(eski, malumot), 'ozi', '', true))
        return { ok: true, token: certToken ?? undefined, message: 'Sizda guvohnoma bor edi: u yangi ma’lumotlaringiz bilan yangilandi.' }
      }
      // shu hisobning ko‘rilmagan arizasi bo‘lsa, yangisi uning o‘rnini oladi: bir odamdan bir nechta ariza yig‘ilmaydi
      const kutgan = malumot.tgChat
        ? (await payload.find({ collection: 'memberships', where: { and: [{ tgChat: { equals: malumot.tgChat } }, { status: { equals: 'tekshir' } }, { certNo: { exists: false } }, { checkReason: { not_equals: TUZATISH } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs.filter((m) => birOdam(m, shaxs))
        : []
      for (const k of kutgan) await payload.delete({ collection: 'memberships', id: k.id, overrideAccess: true })
      if (takror || royxatsiz) {
        // kimning guvohnomasi borligi arizachiga aytilmaydi: ism va sanani boshqa odam ham bilishi mumkin
        await payload.create({ collection: 'memberships', data: { ...malumot, status: 'tekshir', dupOf: takror?.m.id, note: takror?.izoh, checkReason: takror?.sabab || farq || ROYXATSIZ }, overrideAccess: true })
        const suhbat = tgTasdiq?.chat.id
        if (suhbat) after(() => xabarBer(suhbat, 'A’zolik arizangiz Kengashga yuborildi. Ma’lumotlaringiz tekshirilgach, natija shu yerga keladi.'))
        return { ok: true, message: 'Ma’lumotlaringiz qo‘shimcha tekshiriladi. Natija Telegramingizga keladi.' }
      }
      const g = await yangiGuvohnoma(payload, birthDate, malumot)
      const ariza = await payload.create({ collection: 'memberships', data: { ...malumot, ...g, status: 'qabul' }, overrideAccess: true })
      // guvohnoma Telegramga javobdan keyin yuboriladi — odam sahifani kutib qolmaydi
      if (tgTasdiq) after(() => guvohnomaYubor(ariza.id, `Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.${blok ? `\n\n${BLOK_ESLATMA}\n` : ''}`, 'azo', true))
      return { ok: true, token: g.certToken, message: 'Arizangiz qabul qilindi.' }
    })
  } catch (err) {
    logError('a’zolik', err)
    await tgTasdiq?.qaytar()
    // ariza saqlanmasa, surat egasiz qolmasin
    if (suratId) {
      const payload = await getPayload({ config })
      await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
    }
    return { ok: false, message: 'Arizani saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
  }
}
