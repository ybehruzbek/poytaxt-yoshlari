'use server'

import { sql } from '@payloadcms/db-postgres'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { FUQAROLIK, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { KURSLAR, talimTogri, yonalishNomi } from '@/lib/guvohnoma/kengash-nomi'
import { type Lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, sanaTogri, vakolatOxiri } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { type RahbarFarqi, rahbarFarqlari, type RahbarMalumot, rahbarMalumoti, rahbarTahrirMatni, SURAT_FARQI } from '@/lib/guvohnoma/rahbar-tahrir'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { ISM, ismJoriy, SURAT_MAX, suratTayyorla } from '@/lib/guvohnoma/surat'
import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { logError } from '@/lib/log-error'
import { isJins } from '@/lib/shaxs'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import { saytdaIsm } from '@/lib/yetakchi/malumot'
import { arizalarniOtkaz } from '@/lib/yetakchi/otkazish'
import { joyTogri, raqibMatni } from '@/lib/yetakchi/orin'
import { birlik, koordinatorTuzat, orinEgasi } from '@/lib/yetakchi/tuzatish'
import type { Officer } from '@/payload-types'

import { getPayloadClient, getUser } from './auth'
import { isId } from './guard'
import { qayd } from './jurnal'
import { after, revalidatePath } from './keyin'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'
const KURS = KURSLAR.flatMap((k) => k.l)
const ESKIRGAN = xato('Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qaytadan tuzating.')

/** Shakldagi ma’lumot arizadagi qoidalar bilan tekshiriladi. Eski yozuvdagi o‘zgartirilmagan maydon qayta tekshirilmaydi */
async function tekshir(o: Officer, fd: FormData): Promise<{ d: RahbarMalumot } | { xato: string }> {
  const asl = rahbarMalumoti(o)
  const s = (k: keyof RahbarMalumot, max: number) => {
    const v = fd.get(k)
    return typeof v === 'string' ? v.slice(0, max).trim().replace(/\s+/g, ' ') : asl[k]
  }
  const d = { ...asl }
  d.lastName = ismShakli(ismJoriy(s('lastName', 60)))
  d.firstName = ismShakli(ismJoriy(s('firstName', 60)))
  if (!ISM.test(d.lastName)) return { xato: 'Familiyani lotin yozuvida kiriting.' }
  if (!ISM.test(d.firstName)) return { xato: 'Ismni lotin yozuvida kiriting.' }
  if (ornAlmashgan(d.lastName, d.firstName)) return { xato: 'Ism va familiya o‘rni almashgan ko‘rinadi.' }
  d.gender = s('gender', 10)
  if (d.gender !== asl.gender && !isJins(d.gender)) return { xato: 'Jinsini tanlang.' }
  const ota = s('patronymic', 60)
  if (ota !== asl.patronymic || d.gender !== asl.gender) {
    const t = ota ? otaIsmi(ota, isJins(d.gender) ? d.gender : null) : { nom: '', xato: undefined }
    if (t.xato || (t.nom && !ISM.test(t.nom))) return { xato: t.xato ?? 'Otasining ismini lotin yozuvida kiriting.' }
    d.patronymic = t.nom
  }
  d.citizenship = s('citizenship', 20)
  if (d.citizenship !== asl.citizenship && !FUQAROLIK.some((f) => f.v === d.citizenship)) return { xato: 'Fuqaroligini tanlang.' }
  d.place = s('place', 200)
  if (d.place !== asl.place && !(await kengashOttlari()).includes(d.place)) return { xato: 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.' }
  d.course = s('course', 80)
  if (d.course && d.course !== asl.course && !KURS.includes(d.course)) return { xato: 'Kursni ro‘yxatdan tanlang.' }
  d.major = s('major', 100)
  if (d.major !== asl.major) d.major = toJoriyAlifbo(d.major)
  if (d.major && d.major !== asl.major && !talimTogri(d.major)) return { xato: 'Ta’lim yo‘nalishini lotin harflarida yozing.' }

  const koordinator = YETAKCHI_KORADI.includes(o.post)
  if (koordinator) {
    const [post, direction, faculty] = [s('post', 20), s('direction', 60), s('faculty', 60)]
    if (post !== asl.post || direction !== asl.direction || faculty !== asl.faculty) {
      const t = joyTogri({ post: post as Lavozim, direction: yonalishNomi(toJoriyAlifbo(direction)), faculty: toJoriyAlifbo(faculty) })
      if ('xato' in t) return { xato: t.xato }
      Object.assign(d, t.j)
    }
  }
  d.appointedAt = s('appointedAt', 10)
  if (d.appointedAt !== asl.appointedAt) {
    if (!sanaTogri(d.appointedAt) || d.appointedAt > bugunSana()) return { xato: 'Saylangan sanani to‘g‘ri kiriting.' }
    // muddat saylangan sanadan hisoblanadi: o‘tib ketgan bo‘lsa, guvohnoma shu zahoti kuchini yo‘qotar edi
    if (o.certNo) d.certValidUntil = vakolatOxiri(d.appointedAt)
    if (o.certNo && d.certValidUntil <= bugunSana()) return { xato: `Bu sana bilan guvohnoma muddati o‘tgan bo‘ladi: ${nuqtali(d.certValidUntil)}. Vakolat 2,5 yil amal qiladi.` }
  }
  return { d }
}

/** Guvohnomasi hali berilmagan ariza. OTTi almashsa, avvalgi yetakchining javobi kuchini yo‘qotadi: yangi OTT yetakchisi ko‘radi */
async function arizaTuzat(o: Officer, d: RahbarMalumot, photo?: number): Promise<{ ok: true; raqam: string } | { ok: false; xato?: string; band?: undefined }> {
  const koordinator = YETAKCHI_KORADI.includes(o.post)
  const unit = koordinator ? birlik(d) : (o.unit ?? '')
  const kochdi = koordinator && d.place !== o.place
  return (await drizzle()).transaction(async (tx) => {
    for (const p of [...new Set([o.place, d.place])].sort()) await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${p}`}))`)
    if (koordinator && o.leaderReview === 'ha' && !kochdi && (d.post !== o.post || unit !== o.unit)) {
      const b = await orinEgasi(tx, o.id, d.place, d.post, unit)
      if (b) return { ok: false as const, xato: `Bu o‘rinda koordinator bor: ${raqibMatni(b)}.` }
    }
    const r = await tx.execute(sql`UPDATE "officers" SET "last_name" = ${d.lastName}, "first_name" = ${d.firstName}, "patronymic" = ${d.patronymic || null}, "name" = ${[d.lastName, d.firstName, d.patronymic].filter(Boolean).join(' ')},
        "gender" = ${d.gender || null}::"enum_officers_gender", "citizenship" = ${d.citizenship || null}::"enum_officers_citizenship", "place" = ${d.place}, "post" = ${d.post}::"enum_officers_post", "direction" = ${d.direction || null}, "faculty" = ${d.faculty || null}, "unit" = ${unit || null},
        "major" = ${d.major || null}, "course" = ${d.course || null}, "appointed_at" = ${d.appointedAt}${photo ? sql`, "photo_id" = ${photo}` : sql``}${kochdi ? sql`, "status" = 'yangi', "leader_review" = NULL, "leader_note" = NULL, "leader_review_at" = NULL` : sql``}, "updated_at" = now()
      WHERE "id" = ${o.id} AND "cert_no" IS NULL AND "status" IN ('yangi', 'tavsiya') AND "updated_at" = ${o.updatedAt}::timestamptz RETURNING "id"`)
    return r.rows.length ? { ok: true as const, raqam: '' } : { ok: false as const }
  })
}

/**
 * Administrator yetakchi yoki koordinator ma’lumotini o‘zi tuzatadi: berilgan guvohnomada ham, ko‘rib chiqilayotgan arizada ham.
 * `korilgan` — xodim ochgan yozuvning vaqti: shu orada boshqa odam o‘zgartirgan bo‘lsa, ustiga yozilmaydi.
 */
export async function rahbarTahrir(id: number, korilgan: string, fd: FormData): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return { ok: false, message: await ruxsatYoq('Yetakchi va koordinator ma’lumotini faqat administrator tuzatadi.') }
  if (!isId(id) || typeof korilgan !== 'string' || !(fd instanceof FormData)) return xato('Noto‘g‘ri so‘rov.')
  const payload = await getPayloadClient()
  let photo: number | undefined
  let saqlandi = false
  try {
    const o = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
    if (!o) return xato('Yozuv topilmadi.')
    const berilgan = o.status === 'qabul' && !!o.certNo
    if (berilgan ? guvohnomaHolati(o, bugunSana()) !== 'haqiqiy' : !!o.certNo || !['yangi', 'tavsiya'].includes(o.status ?? '')) return xato(o.certNo ? 'Faqat amaldagi guvohnoma tuzatiladi.' : 'Ariza allaqachon ko‘rib chiqilgan.')
    if (o.updatedAt !== korilgan) return ESKIRGAN
    const t = await tekshir(o, fd)
    if ('xato' in t) return xato(t.xato)
    const { d } = t
    if (berilgan && d.place !== o.place && o.post !== 'yetakchi') return xato('Koordinatorni o‘z yetakchisi tasdiqlagan. Boshqa oliy ta’lim tashkilotiga o‘tgan bo‘lsa, guvohnomasini bekor qiling, u yangi ariza beradi.')
    const l: RahbarFarqi[] = rahbarFarqlari(o, d)
    const f = fd.get('photo')
    if (f instanceof File && f.size) {
      if (f.size > SURAT_MAX) return xato('Surat hajmi 8 MB dan oshmasin.')
      if (suratNavbatiTola()) return xato('Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.')
      const r = await navbatda(() => suratTayyorla(f), true)
      if ('xato' in r) return xato(r.xato)
      photo = (await payload.create({ collection: 'membership-photos', data: {}, file: { data: r.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: r.surat.length }, overrideAccess: true })).id
      l.push(SURAT_FARQI)
    }
    if (!l.length) return xato('Hech narsa o‘zgarmadi.')
    const ozgargan = Object.fromEntries(l.filter((x) => x.k !== 'photo').map((x) => [x.k, d[x.k as keyof RahbarMalumot]]))
    const r = berilgan ? await koordinatorTuzat(o, { ...ozgargan, ...(photo && { photo }) }) : await arizaTuzat(o, d, photo)
    if (!r.ok) return r.xato ? xato(r.xato) : r.band ? xato(`Bu o‘rinda koordinator yoki yetakchi bor: ${raqibMatni(r.band)}. Avval uni bekor qiling yoki o‘zgartiring.`) : ESKIRGAN
    saqlandi = true
    const eskiSurat = photo && typeof o.photo === 'number' ? ` (avvalgisi № ${o.photo})` : ''
    const tarix = [...l.map((x) => (x.k === 'photo' ? `${x.t} almashtirildi${eskiSurat}` : `${x.t}: ${x.eski || 'yo‘q'} → ${x.yangi || 'yo‘q'}`)), ...(berilgan && r.raqam !== o.certNo ? [`Raqami: ${o.certNo} → ${r.raqam}`] : [])].join('; ')
    await qayd('officers', id, berilgan ? 'Guvohnoma ma’lumoti tuzatildi' : 'Arizadagi ma’lumot tuzatildi', tarix)
    if (berilgan) {
      const ism = [d.lastName, d.firstName, d.patronymic].filter(Boolean).join(' ')
      if (o.post === 'yetakchi' && ism !== o.name && d.place === o.place) await saytdaIsm(o, ism).catch((e) => logError('rahbar-tahrir', e))
      const chat = typeof o.tgChat === 'number' ? o.tgChat : null
      const izohXom = fd.get('izoh')
      const izoh = typeof izohXom === 'string' ? izohXom.slice(0, 500).trim() : ''
      if (chat)
        after(async () => {
          const karta = l.some((x) => x.karta)
          if (karta) await guvohnomaOchir(chat, o.certNo!, 'yangilandi')
          await xabarBer(chat, rahbarTahrirMatni(l, o.certNo!, r.raqam, izoh))
          if (karta) await guvohnomaYubor(id, 'To‘g‘rilangan guvohnomangiz.', 'rahbar')
        })
    } else if (d.place !== o.place) after(() => arizalarniOtkaz())
    revalidatePath(KENGASH, 'page')
    revalidatePath('/boshqaruv/kiruvchi', 'layout')
    if (!berilgan) return { ok: true, message: d.place !== o.place && YETAKCHI_KORADI.includes(o.post) ? 'Ariza tuzatildi. Endi uni yangi OTTning yoshlar yetakchisi ko‘rib chiqadi.' : 'Ariza tuzatildi' }
    return { ok: true, message: `Guvohnoma tuzatildi${r.raqam === o.certNo ? '' : `, yangi raqami: ${r.raqam}`}${o.tgChat ? ', egasiga yuborilmoqda' : '. Egasining Telegrami yo‘q, unga o‘zingiz xabar bering'}` }
  } catch (e) {
    logError('rahbar-tahrir', e)
    return xato(saqlandi ? 'Ma’lumot saqlandi, lekin yakunlashda xato chiqdi. Sahifani yangilang.' : 'Saqlab bo‘lmadi. Qayta urinib ko‘ring.')
  } finally {
    // saqlanmagan bo‘lsa, yuklangan surat serverda qolib ketmaydi
    if (photo && !saqlandi) await payload.delete({ collection: 'membership-photos', id: photo, overrideAccess: true }).catch((e) => logError('surat', e))
  }
}
