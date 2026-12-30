import 'server-only'

import type { Payload } from 'payload'

import { joyXatosi, ottTop } from '@/lib/joy-nomi'
import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { isBand, isJins, XORIJ } from '@/lib/shaxs'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { javobKut, javobYoli } from '@/lib/yetakchi/suhbat'
import type { Membership, Officer } from '@/payload-types'

import { FUQAROLIK, guvohnomaHolati } from './daraja'
import { amalQilishMuddati, bugunSana, sanaTogri, yoshXatosi } from './muddat'
import { ottlarRoyxati } from './ottlar'
import { saylanganMuddati } from './saylangan'
import { birOdam } from './shaxs-kaliti'
import { ISM, ismJoriy } from './surat'
import { type Kim, malumotOl, type Ozgarish, ozgarishlar, tahrirMatni, type TahrirMalumot } from './tahrir-matn'

/** Xodim yoki a’zo tuzatgan ma’lumot arizadagi qoidalar bilan tekshiriladi va bitta shaklga keltiriladi */
export async function tahrirTekshir(x: TahrirMalumot, /** a’zolikdagi yosh chegarasi volontyorga tegishli emas */ yoshsiz = false, /** a’zoning Telegrami: saylangan yetakchiga yosh chegarasi yo‘q */ chat: Membership['tgChat'] = null): Promise<{ data: TahrirMalumot; royxatsiz: boolean } | { xato: string }> {
  const s = Object.fromEntries(Object.entries(malumotOl(x)).map(([k, v]) => [k, String(v).trim().replace(/\s+/g, ' ')])) as TahrirMalumot
  const [lastName, firstName] = [s.lastName, s.firstName].map((v) => ismShakli(ismJoriy(v)))
  if (!ISM.test(lastName)) return { xato: 'Familiyani lotin yozuvida kiriting.' }
  if (!ISM.test(firstName)) return { xato: 'Ismni lotin yozuvida kiriting.' }
  if (ornAlmashgan(lastName, firstName)) return { xato: 'Ism va familiya o‘rni almashgan ko‘rinadi.' }
  if (!isJins(s.gender)) return { xato: 'Jinsini tanlang.' }
  const ota = otaIsmi(s.patronymic.slice(0, 60), s.gender)
  if (ota.xato || !ISM.test(s.patronymic) || !ISM.test(ota.nom)) return { xato: ota.xato ?? 'Otasining ismini lotin yozuvida kiriting.' }
  if (!sanaTogri(s.birthDate)) return { xato: 'Tug‘ilgan sanani to‘liq kiriting.' }
  const yosh = yoshsiz ? null : yoshXatosi(s.birthDate, bugunSana(), !!(await saylanganMuddati(chat, { lastName, firstName })))
  if (yosh) return { xato: yosh }
  if (!FUQAROLIK.some((f) => f.v === s.citizenship)) return { xato: 'Fuqaroligini tanlang.' }
  if (s.email && (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s.email) || s.email.length > 160)) return { xato: 'Elektron pochta manzilini to‘g‘ri kiriting.' }
  if (!isBand(s.band)) return { xato: 'O‘qishi yoki ishlashini tanlang.' }
  const l = await ottlarRoyxati()
  let place = s.place.length > 200 ? s.place : toJoriyAlifbo(s.place)
  const joy = joyXatosi(s.band, place)
  if (joy) return { xato: joy }
  let region = s.region === XORIJ || l.some((h) => h.hudud === s.region) ? s.region : ''
  let royxatsiz = false
  if (s.band === 'talaba') {
    const topildi = ottTop(place, l.flatMap((h) => h.ott))
    if (topildi) {
      place = topildi
      region = l.find((h) => h.ott.includes(topildi))!.hudud
    } else royxatsiz = true
  } else if (!region) return { xato: 'Hududni tanlang.' }
  return { data: { ...s, lastName, firstName, patronymic: ota.nom, place, region }, royxatsiz }
}

/** Tuzatilgan ism va sana bilan boshqa amaldagi guvohnoma bormi (bitta odamda ikkita guvohnoma bo‘lmaydi) */
export async function boshqaGuvohnoma(payload: Payload, id: number, d: TahrirMalumot): Promise<Membership | undefined> {
  const r = await payload.find({ collection: 'memberships', where: { and: [{ id: { not_equals: id } }, { certNo: { exists: true } }, { birthDate: { equals: d.birthDate } }] }, limit: 0, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.find((m) => birOdam(m, d) && guvohnomaHolati(m, bugunSana()) === 'haqiqiy')
}

/** Guvohnoma ma’lumotini almashtiradi: raqami, bosqichi va berilgan sanasi o‘zgarmaydi. birmaBir ichida chaqiriladi */
export async function tahrirSaqla(payload: Payload, eski: Membership, d: TahrirMalumot): Promise<Ozgarish[]> {
  const l = ozgarishlar(eski, d)
  if (l.length)
    await payload.update({
      collection: 'memberships',
      id: eski.id,
      data: { ...(Object.fromEntries(l.map((o) => [o.k, d[o.k] || null])) as Partial<Membership>), name: [d.lastName, d.firstName, d.patronymic].join(' '), birthYear: Number(d.birthDate.slice(0, 4)), certValidUntil: amalQilishMuddati(d.birthDate, await saylanganMuddati(eski.tgChat, d)) },
      overrideAccess: true,
    })
  return l
}

/** A’zoga botda: nima edi, nima bo‘ldi. Kartadagi yozuv o‘zgargan bo‘lsa, eski fayllar olib tashlanib, yangilari yuboriladi */
export async function tahrirXabari(m: Pick<Membership, 'id' | 'certNo' | 'tgChat'>, l: Ozgarish[], kim: Kim, izoh = '', fayl = l.some((o) => o.karta), /** yetakchi tahrirlagan bo‘lsa: javob uning o‘ziga boradi */ yetakchi?: Officer): Promise<void> {
  const chat = typeof m.tgChat === 'number' ? m.tgChat : m.tgChat?.id
  if (!chat || !m.certNo) return
  if (fayl) await guvohnomaOchir(chat, m.certNo, 'yangilandi')
  const yol = yetakchi ? await javobYoli(yetakchi, chat) : null
  const matn = l.length ? tahrirMatni(l, m.certNo, kim, izoh, yol?.gap) : yetakchi ? `Yoshlar yetakchingiz ${yetakchi.name} guvohnomangizdagi suratni almashtirdi. Guvohnoma raqamingiz o‘zgarmadi. ${yol?.gap ?? 'Xato bo‘lsa, shu yerga yozing.'}` : 'Ma’lumotlaringiz yangilandi. Guvohnoma raqamingiz o‘zgarmadi.'
  if (l.length) await xabarBer(chat, matn)
  if (fayl) await guvohnomaYubor(m.id, l.length ? 'To‘g‘rilangan guvohnomangiz.' : matn)
  await javobKut(yol, `Ma’lumot yangilandi:\n${l.length ? l.map((o) => `${o.t}: ${o.eski || 'ko‘rsatilmagan'} → ${o.yangi || 'ko‘rsatilmagan'}`).join('\n') : 'Guvohnomadagi surat almashtirildi'}`, matn)
}
