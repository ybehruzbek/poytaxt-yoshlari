import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import type { Payload, Where } from 'payload'

import { tekis } from '@/lib/qidir'
import { logError } from '@/lib/log-error'
import { drizzle } from '@/lib/tgchat/yozish'
import type { Membership } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { amalQilishMuddati, bugunSana } from './muddat'
import { yangiKod, yangiRaqam, yangiToken } from './raqam'
import { OZ_FARQI } from './tahrir-matn'
import { birOdam, oxshashOdam } from './shaxs-kaliti'

/**
 * Bir odamga bitta guvohnoma. Ism, sana va Telegram bir xil bo‘lsa, eski guvohnoma yangilanadi (raqami o‘zgarmaydi);
 * faqat bittasi (yoki telefoni, surati) mos kelsa, ariza guvohnomasiz saqlanadi va qarorni xodim qabul qiladi (“tekshir”).
 * Telegram hisobi butunlay boshqa odamga tegishli bo‘lsa (ismi ham, sanasi ham boshqa), ariza qabul qilinmaydi (“band”).
 */
export const SURAT_BEGONA = 'Yuklangan surat boshqa a’zoning guvohnomasida ham bor.'
/** A’zo o‘z sahifasidan ism yoki sanani tuzatishni so‘ragan: `dupOf` — o‘zining guvohnomasi */
export const TUZATISH = 'A’zo o‘z guvohnomasidagi ma’lumotni tuzatishni so‘ragan.'
export const SHU_TELEGRAM = 'Shu Telegram hisobi bilan boshqa ism yoki tug‘ilgan sanaga guvohnoma berilgan.'
export const ROYXATSIZ = 'O‘qish joyi OTTlar ro‘yxatida topilmadi. Nomi to‘g‘riligini tekshiring.'
/** Ariza berilganda guvohnoma shu Telegram hisobiniki edi: qaror paytida ham shunday bo‘lishi shart. Boshqa sabablarda hisob ataylab almashishi mumkin */
export const oziniki = (sabab: string | null | undefined) => !!sabab && ([TUZATISH, SURAT_BEGONA, SHU_TELEGRAM, ROYXATSIZ].includes(sabab) || sabab.startsWith(OZ_FARQI))
export type Takror = { tur: 'yangilash' | 'tekshir' | 'band'; m: Membership; sabab: string; izoh?: string }
type Arizachi = { lastName: string; firstName: string; birthDate: string; phone: string }

export async function takrorTop(payload: Payload, a: Arizachi, chat: number | undefined, suratlar: number[] = []): Promise<Takror | null> {
  const or: Where[] = [{ birthDate: { equals: a.birthDate } }, { phone: { equals: a.phone } }, ...(chat ? [{ tgChat: { equals: chat } }] : []), ...(suratlar.length ? [{ photo: { in: suratlar } }] : [])]
  const r = await payload.find({ collection: 'memberships', where: { and: [{ certNo: { exists: true } }, { or }] }, sort: '-createdAt', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const bugun = bugunSana()
  // “qayta olsin” deb bekor qilingan guvohnoma o‘z egasiga (shu Telegram hisobiga) to‘siq bo‘lmaydi
  const l = r.docs.filter((m) => !(m.certReissue && m.certRevokedAt && m.status !== 'rad' && chat && m.tgChat === chat))
  const odam = l.filter((m) => birOdam(m, a))
  const tg = chat ? l.filter((m) => m.tgChat === chat) : []
  const ozi = odam.find((m) => chat && m.tgChat === chat && guvohnomaHolati(m, bugun) === 'haqiqiy')
  const suratli = l.filter((m) => typeof m.photo === 'number' && suratlar.includes(m.photo))
  // o‘z guvohnomasini yangilayotgan odam ham boshqa a’zoning suratini qo‘ya olmaydi
  if (ozi) return suratli.some((m) => !birOdam(m, a)) ? { tur: 'tekshir', m: ozi, sabab: SURAT_BEGONA } : { tur: 'yangilash', m: ozi, sabab: '' }
  // Telegram hisobi boshqa odamniki bo‘lsa, javob hamisha bir xil: boshqa a’zolar bilan o‘xshashlik arizachiga bilinmaydi.
  // Xatosini tuzatayotgan odamda ism yoki sanadan kamida bittasi saqlanib qoladi; hammasi boshqa bo‘lsa — boshqa odam
  const oxshash = (m: Membership) => m.birthDate === a.birthDate || [m.lastName, m.firstName].some((x) => [a.lastName, a.firstName].some((y) => tekis(x ?? '') === tekis(y)))
  const band = tg.find((m) => guvohnomaHolati(m, bugun) === 'haqiqiy')
  if (band && !tg.some(oxshash)) return { tur: 'band', m: band, sabab: '' }
  // butunlay bekor qilingan guvohnoma egasi qayta ariza bilan o‘zi yangisini ololmaydi
  const amalda = (x: Membership[]) => x.find((m) => guvohnomaHolati(m, bugun) === 'haqiqiy') ?? x[0]
  const topildi: [Membership | undefined, string][] = [
    [amalda(odam), 'Shu ism va tug‘ilgan sana bilan avval guvohnoma berilgan, lekin Telegram hisobi boshqa.'],
    [amalda(tg), SHU_TELEGRAM],
    [amalda(l.filter((m) => oxshashOdam(m, a))), 'Tug‘ilgan sanasi bir xil, ism-familiyasi juda o‘xshash a’zo bor.'],
    [amalda(suratli), 'Shu surat bilan boshqa ismga guvohnoma berilgan.'],
    [amalda(l.filter((m) => m.phone === a.phone)), 'Shu telefon raqami bilan boshqa ismga guvohnoma berilgan.'],
  ]
  const t = topildi.find(([m]) => m)
  if (!t?.[0]) return null
  // asosiysidan boshqa mosliklar ham xodimga ko‘rinadi (ichki izoh)
  const yana = topildi.filter(([m]) => m && m.id !== t[0]!.id).map(([m, s]) => `${m!.certNo}, ${m!.name}: ${s}`)
  return { tur: 'tekshir', m: t[0], sabab: t[1], izoh: yana.length ? `Diqqat, yana o‘xshash a’zolar bor:\n${yana.join('\n')}` : undefined }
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
