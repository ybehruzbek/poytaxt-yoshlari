import 'server-only'

import type { Payload } from 'payload'

import { ismShakli, ornAlmashgan, otaIsmi } from '@/lib/ism'
import { isJins, type Jins } from '@/lib/shaxs'

import { bugunSana, sanaTogri, yosh } from './muddat'
import { yangiKod } from './raqam'
import { ISM, ismJoriy } from './surat'

const str = (v: FormDataEntryValue | null) => (typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '')
export type VolShaxsXato = Partial<Record<'lastName' | 'firstName' | 'patronymic' | 'birthDate' | 'gender', string>>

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
  if (!gender) errors.gender = 'Jinsingizni tanlang.'
  return { errors, yosh: y ?? 0, data: { name: [lastName, firstName, ota.nom].join(' '), lastName, firstName, patronymic: ota.nom, birthDate, birthYear: Number(birthDate.slice(0, 4)), gender: gender ?? undefined } }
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
