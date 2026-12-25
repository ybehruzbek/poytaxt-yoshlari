import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Payload, Where } from 'payload'

import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'
import type { Membership } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { amalQilishMuddati, bugunSana } from './muddat'
import { yangiKod, yangiRaqam, yangiToken } from './raqam'
import { birOdam } from './shaxs-kaliti'

/**
 * Bir odamga bitta guvohnoma. Ism, sana va Telegram bir xil bo‘lsa, eski guvohnoma yangilanadi (raqami o‘zgarmaydi);
 * faqat bittasi mos kelsa, ariza guvohnomasiz saqlanadi va qarorni xodim qabul qiladi (holati “tekshir”).
 */
export type Takror = { tur: 'yangilash' | 'tekshir'; m: Membership }
type Arizachi = { lastName: string; firstName: string; birthDate: string }

export async function takrorTop(payload: Payload, a: Arizachi, chat: number | undefined): Promise<Takror | null> {
  const or: Where[] = [{ birthDate: { equals: a.birthDate } }, ...(chat ? [{ tgChat: { equals: chat } }] : [])]
  const r = await payload.find({ collection: 'memberships', where: { and: [{ certNo: { exists: true } }, { or }] }, sort: '-createdAt', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const bugun = bugunSana()
  // “qayta olsin” deb bekor qilingan guvohnoma o‘z egasiga (shu Telegram hisobiga) to‘siq bo‘lmaydi
  const l = r.docs.filter((m) => !(m.certReissue && chat && m.tgChat === chat && guvohnomaHolati(m, bugun) === 'bekor'))
  const odam = l.filter((m) => birOdam(m, a))
  const tg = chat ? l.filter((m) => m.tgChat === chat) : []
  const ozi = odam.find((m) => chat && m.tgChat === chat && guvohnomaHolati(m, bugun) === 'haqiqiy')
  if (ozi) return { tur: 'yangilash', m: ozi }
  // butunlay bekor qilingan guvohnoma egasi qayta ariza bilan o‘zi yangisini ololmaydi
  const boshqa = odam.find((m) => guvohnomaHolati(m, bugun) === 'haqiqiy') ?? odam[0] ?? tg[0]
  return boshqa ? { tur: 'tekshir', m: boshqa } : null
}

const MALUMOT = ['name', 'lastName', 'firstName', 'patronymic', 'birthDate', 'birthYear', 'gender', 'citizenship', 'phone', 'email', 'place', 'band', 'region', 'photo', 'tgChat'] as const
export type Malumot = Partial<Pick<Membership, (typeof MALUMOT)[number]>>

/** Eski guvohnomaga yangi ma’lumot yoziladi: raqami, bosqichi va berilgan sanasi o‘zgarmaydi. Telegram hisobi almashsa, eski shaxsiy havola ishlamay qoladi */
export async function yangila(payload: Payload, eski: Membership, y: Malumot): Promise<void> {
  const chat = (m: Malumot) => (m.tgChat && typeof m.tgChat === 'object' ? m.tgChat.id : (m.tgChat ?? null))
  const almashdi = !!chat(y) && chat(y) !== chat(eski)
  const data = Object.fromEntries(MALUMOT.map((k) => [k, y[k] ?? null])) as Malumot
  await payload.update({ collection: 'memberships', id: eski.id, data: { ...data, tgChat: y.tgChat ?? eski.tgChat, certValidUntil: amalQilishMuddati(y.birthDate!), ...(almashdi ? { certToken: yangiToken() } : {}) }, overrideAccess: true })
  const surat = typeof eski.photo === 'object' ? eski.photo?.id : eski.photo
  const yangi = typeof y.photo === 'object' ? y.photo?.id : y.photo
  if (surat && surat !== yangi) await payload.delete({ collection: 'membership-photos', id: surat, overrideAccess: true }).catch((e) => logError('surat', e))
}

export const yangiGuvohnoma = async (payload: Payload, birthDate: string) => {
  const bugun = bugunSana()
  return { level: 'azo' as const, certNo: await yangiRaqam(payload, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: amalQilishMuddati(birthDate), certToken: yangiToken(), certCode: yangiKod() }
}

/** Tekshirilayotgan arizani bitta xodim band qiladi: tugma ikki marta bosilsa, ikkinchisi hech narsa qilmaydi */
export async function bandQil(id: number, holat: 'qabul' | 'rad'): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "memberships" SET "status" = ${holat}::"enum_memberships_status", "updated_at" = now() WHERE "id" = ${id} AND "status" = 'tekshir' AND "cert_no" IS NULL RETURNING "id"`)
  return r.rows.length > 0
}
export const bandniQaytar = async (id: number) => (await drizzle()).execute(sql`UPDATE "memberships" SET "status" = 'tekshir' WHERE "id" = ${id} AND "cert_no" IS NULL`).catch(() => null)

let oldingi: Promise<unknown> = Promise.resolve()
/** Takrorni qidirish va saqlash birma-bir bajariladi: ketma-ket ikki marta yuborilgan ariza ikkita guvohnoma olmaydi (sayt bitta jarayonda ishlaydi) */
export function birmaBir<T>(f: () => Promise<T>): Promise<T> {
  const r = oldingi.then(f, f)
  oldingi = r.catch(() => {})
  return r
}
