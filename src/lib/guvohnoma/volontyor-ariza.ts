import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'

import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { tugJoyOqi } from '@/lib/tug-joy'
import { drizzle } from '@/lib/tgchat/yozish'
import { isJins, type Jins } from '@/lib/shaxs'

import { bugunSana, sanaTogri, yosh } from './muddat'
import { yangiKod } from './raqam'
import { ISM, ismJoriy } from './surat'

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
export type VolShaxsXato = Partial<Record<'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'birthRegion' | 'gender', string>>

/** Volontyorning shaxsiy ma’lumoti: a’zolik arizasidagi ism qoidalari, yoshi Qonunning 12-moddasi bo‘yicha 16 dan */
export function volShaxs(fd: FormData) {
  const [lastName, firstName] = ['lastName', 'firstName'].map((k) => ismShakli(ismJoriy(str(fd.get(k)))))
  const [otasi, birthDate, g] = ['patronymic', 'birthDate', 'gender'].map((k) => str(fd.get(k)))
  const gender: Jins | null = isJins(g) ? g : null
  const ota = otaIsmi(otasi.slice(0, 60), gender)
  const errors: VolShaxsXato = {}
  if (!ISM.test(lastName)) errors.lastName = 'Familiyangizni lotin yozuvida kiriting.'
  if (!ISM.test(firstName)) errors.firstName = 'Ismingizni lotin yozuvida kiriting.'
  else if (ornAlmashgan(lastName, firstName)) errors.firstName = 'Ism va familiya o‘rni almashgan ko‘rinadi. Tekshirib, to‘g‘rilang.'
  if (!ISM.test(otasi) || !ISM.test(ota.nom)) errors.patronymic = 'Otangizning ismini lotin yozuvida kiriting.'
  else if (ota.xato) errors.patronymic = ota.xato
  const y = sanaTogri(birthDate) ? yosh(birthDate, bugunSana()) : null
  if (y === null) errors.birthDate = 'Tug‘ilgan sanangizni to‘liq kiriting.'
  else if (y < 16) errors.birthDate = 'Volontyorlik faoliyatini 16 yoshga to‘lgan shaxslar amalga oshirishi mumkin (Qonunning 12-moddasi).'
  else if (y > 35) errors.birthDate = 'Volontyorlikka ariza 35 yoshdan oshmagan shaxslardan qabul qilinadi.'
  const joy = tugJoyOqi(str(fd.get('birthRegion')), str(fd.get('birthDistrict')))
  if ('xato' in joy) errors.birthRegion = joy.xato
  if (!gender) errors.gender = 'Jinsingizni tanlang.'
  return { errors, yosh: y ?? 0, data: { name: [lastName, firstName, ota.nom].join(' '), lastName, firstName, patronymic: ota.nom, birthDate, birthYear: Number(birthDate.slice(0, 4)), ...('xato' in joy ? {} : joy), gender: gender ?? undefined } }
}

/**
 * “Takroriy” ariza xodimlar navbatiga tushmaydi, shuning uchun faqat shu raqamdan boshqa ochiq ariza yoki amaldagi guvohnoma bo‘lsa
 * qo‘yiladi. Arizasi rad etilgan yoki guvohnomasi bekor qilingan odamning qayta arizasi esa yangi ariza sifatida navbatda turadi.
 */
export async function volTakrormi(phone: string): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`SELECT 1 FROM "volunteers" WHERE "phone" = ${phone} AND "status"::text <> 'rad'
    AND ("cert_no" IS NOT NULL OR "created_at" > now() - interval '30 days')
    AND NOT ("cert_no" IS NOT NULL AND ("cert_revoked_at" IS NOT NULL OR "cert_valid_until" < ${bugunSana()})) LIMIT 1`)
  return r.rows.length > 0
}

export const suratSaqla = async (payload: Payload, surat: Buffer, iz: string): Promise<number> =>
  (await payload.create({ collection: 'membership-photos', data: { iz }, file: { data: surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: surat.length }, overrideAccess: true })).id

/** Ariza saqlanmay qolsa, surat egasiz qolmasin */
export async function suratOchir(id: number | undefined): Promise<void> {
  if (!id) return
  const { getPayload } = await import('payload')
  const payload = await getPayload({ config: (await import('@payload-config')).default })
  await payload.delete({ collection: 'membership-photos', id, overrideAccess: true }).catch(() => null)
}
