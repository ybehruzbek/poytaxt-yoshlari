import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Membership, MembershipPhoto, Officer, TgChat, Volunteer } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { YETAKCHI_KORADI } from './lavozim'
import { bugunSana, sanaTogri, yoshXatosi } from './muddat'
import { saylanganMuddati } from './saylangan'
import { birOdam, oxshashOdam } from './shaxs-kaliti'
import { oxshashSuratlar } from './surat-izi'
import { birmaBir, takrorTop, TUZATISH, yangiGuvohnoma } from './takror'
import { suratOchir, suratSaqla } from './volontyor-ariza'

/**
 * Har bir yetakchi va koordinator avval Ittifoq a’zosi bo‘ladi (2027-01-02 qarori): a’zolik guvohnomasi uning arizasidagi ma’lumot,
 * tug‘ilgan sanasi va joyi bilan o‘zi beriladi, yetakchi yoki koordinator guvohnomasi undan keyin.
 */
export type AzolikNatija =
  | 'bor' // amaldagi a’zolik guvohnomasi bor
  | 'berildi'
  | 'tekshir' // o‘xshash a’zo bor: qarorni xodim “A’zolik arizalari”da qabul qiladi
  | 'malumotsiz' // tug‘ilgan sanasi yoki joyi yo‘q
  | 'yosh' // 30 yoshdan oshgan: saylangani tasdiqlangandan keyin beriladi (Ustavning 4.3-bandi)
  | 'band' // Telegram hisobi boshqa a’zoniki
  | 'ogohlantirish' // botni bir marta bloklagan: qoidani bilib, rozilik berishi kerak
  | 'blok' // botni hozir bloklab turibdi yoki ikki marta bloklagan: a’zolik guvohnomasi berilmaydi
  | 'hisobsiz'

type Shaxs = { lastName?: string | null; firstName?: string | null; birthDate?: string | null }
const raqam = (x: unknown) => (x && typeof x === 'object' ? (x as { id: number }).id : ((x as number | null) ?? null))
/** Bitta Telegram hisobidagi ikki yozuv bir odamnikimi: familiyasi ham, ismi ham mos keladi, sanasi ikkalasida bo‘lsa, u ham bir xil. Oila a’zolarining ma’lumoti aralashmasin */
export function birShaxs(a: Shaxs, b: Shaxs): boolean {
  if (a.birthDate && b.birthDate && a.birthDate !== b.birthDate) return false
  const [x, y] = [a, b].map((s) => ({ lastName: s.lastName ?? '', firstName: s.firstName ?? '', birthDate: '-' }))
  return birOdam(x, y) || oxshashOdam(x, y)
}

export type Tug = { birthDate: string; birthRegion: string; birthDistrict: string }
/** Shu odamning hisobidagi hamma yozuvlari va ulardan topilgan tug‘ilgan sanasi, joyi */
export async function shaxsYozuvlari(chat: number, kim: Shaxs) {
  const p = await db()
  const o = { where: { tgChat: { equals: chat } }, sort: '-createdAt', limit: 50, depth: 0, pagination: false, overrideAccess: true } as const
  const [r, a, v] = await Promise.all([p.find({ collection: 'officers', ...o }), p.find({ collection: 'memberships', ...o }), p.find({ collection: 'volunteers', ...o })])
  const men = <T extends Officer | Membership | Volunteer>(l: T[]) => l.filter((x) => birShaxs(x, kim))
  // tuzatish so‘rovi hali tasdiqlanmagan: undagi ma’lumot olinmaydi
  const [rahbar, azo, vol] = [men(r.docs), men(a.docs).filter((m) => m.checkReason !== TUZATISH || m.certNo), men(v.docs)]
  const amalda = azo.find((m) => m.certNo && guvohnomaHolati(m, bugunSana()) === 'haqiqiy') ?? null
  const l = [...(amalda ? [amalda] : []), ...rahbar, ...azo, ...vol]
  const joy = l.find((x) => x.birthRegion)
  const tug: Tug = { birthDate: l.find((x) => x.birthDate && sanaTogri(x.birthDate))?.birthDate ?? '', birthRegion: joy?.birthRegion ?? '', birthDistrict: joy?.birthDistrict ?? '' }
  return { rahbar, azo, vol, amalda, tug }
}

/** Yozuvlarga tug‘ilgan sana va joy yoziladi. Guvohnomadagi sana bu yerda o‘zgarmaydi: u “Ma’lumotni tuzatish” orqali to‘g‘rilanadi */
export async function tugYoz(chat: number, kim: Shaxs, y: Partial<Tug>): Promise<void> {
  const d = await drizzle()
  const s = await shaxsYozuvlari(chat, kim)
  // faqat shu ustunlar yoziladi: Payload `update` shu lahzada tasdiqlangan arizaning holatini eskisiga qaytarib qo‘yardi
  const ids = (l: { id: number }[]) => sql`"id" IN (SELECT json_array_elements_text(${JSON.stringify(l.map((x) => x.id))}::json)::int)`
  if (y.birthDate) await d.execute(sql`UPDATE "officers" SET "birth_date" = ${y.birthDate} WHERE ${ids(s.rahbar)}`)
  if (y.birthRegion) for (const [t, l] of [['officers', s.rahbar], ['memberships', s.azo], ['volunteers', s.vol]] as const) await d.execute(sql`UPDATE ${sql.identifier(t)} SET "birth_region" = ${y.birthRegion}, "birth_district" = ${y.birthDistrict ?? ''} WHERE ${ids(l)}`)
}

async function suratNusxasi(photo: Officer['photo']): Promise<{ id: number; iz: string } | null> {
  const p = await db()
  const s = photo && typeof photo === 'object' ? photo : photo ? ((await p.findByID({ collection: 'membership-photos', id: photo, depth: 0, overrideAccess: true, disableErrors: true })) as MembershipPhoto | null) : null
  if (!s?.filename) return null
  const b = await readFile(path.join(process.cwd(), 'private-uploads/azo-suratlari', path.basename(s.filename))).catch(() => null)
  // alohida nusxa: guvohnomalardan biri o‘chirilsa yoki surati almashsa, ikkinchisi suratsiz qolmaydi
  return b ? { id: await suratSaqla(p, b, s.iz ?? '-'), iz: s.iz ?? '' } : null
}

const blokRozi = (chat: number) => `tugilgan-sana:${chat}:blok`
/** Botni bir marta bloklab, guvohnomasi bekor qilingan va qoidaga hali rozilik bermagan odam */
export async function blokOgohi(chat: TgChat): Promise<boolean> {
  return chat.blokSoni === 1 && !(await (await drizzle()).execute(sql`SELECT 1 FROM "tg_notices" WHERE "key" = ${blokRozi(chat.id)}`)).rows.length
}

/** A’zolik guvohnomasi bo‘lmasa, beradi. `rozi` — odamning o‘zi hozir rozilik berdi (bot bloklansa nima bo‘lishi unga aytilgan). Ikki marta chaqirilsa ham bitta guvohnoma chiqadi. `birmaBir` ichidan chaqirilmaydi */
export async function azolikBer(id: number, rozi = false): Promise<AzolikNatija> {
  const p = await db()
  const o = await p.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  const chat = raqam(o?.tgChat)
  const hisob = chat ? await p.findByID({ collection: 'tg-chats', id: chat, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!o || !chat || !hisob) return 'hisobsiz'
  // arizadagi raqam tekshirilmagan: Telegram tasdiqlagani asosiy
  const phone = hisob.phone || o.phone
  let surat: number | undefined
  try {
    const r = await birmaBir(async (): Promise<{ n: AzolikNatija; azo?: number }> => {
      const s = await shaxsYozuvlari(chat, o)
      if (s.amalda) return { n: 'bor' }
      if (!s.tug.birthDate || !s.tug.birthRegion) return { n: 'malumotsiz' }
      if (s.azo.some((m) => m.status === 'tekshir' && !m.certNo)) return { n: 'tekshir' }
      // a’zolik arizasidagi qoida: bot bloklangani uchun guvohnomasi bekor qilingan odam uni shu yo‘l bilan ham qaytarib ololmaydi
      if (hisob.blocked || (hisob.blokSoni ?? 0) >= 2) return { n: 'blok' }
      if (await blokOgohi(hisob)) {
        if (!rozi) return { n: 'ogohlantirish' }
        await (await drizzle()).execute(sql`INSERT INTO "tg_notices" ("key", "updated_at", "created_at") VALUES (${blokRozi(chat)}, now(), now()) ON CONFLICT ("key") DO NOTHING`)
      }
      const { birthDate } = s.tug
      if (yoshXatosi(birthDate, bugunSana(), !!(await saylanganMuddati(chat, o)))) return { n: 'yosh' }
      const shaxs = { lastName: o.lastName, firstName: o.firstName, birthDate, phone }
      if ((await takrorTop(p, shaxs, chat))?.tur === 'band') return { n: 'band' }
      const n = await suratNusxasi(o.photo)
      surat = n?.id
      const takror = await takrorTop(p, shaxs, chat, n?.iz.includes('=') ? await oxshashSuratlar(p, n.iz, n.id) : [])
      const malumot = {
        name: o.name,
        lastName: o.lastName,
        firstName: o.firstName,
        patronymic: o.patronymic || undefined,
        ...s.tug,
        birthYear: Number(birthDate.slice(0, 4)),
        gender: o.gender ?? undefined,
        citizenship: o.citizenship ?? undefined,
        phone,
        email: o.email || undefined,
        place: o.place,
        band: YETAKCHI_KORADI.includes(o.post) ? ('talaba' as const) : undefined,
        photo: surat,
        tgChat: chat,
      }
      if (takror) {
        await p.create({ collection: 'memberships', data: { ...malumot, status: 'tekshir', dupOf: takror.m.id, note: takror.izoh, checkReason: takror.sabab || 'Yetakchi yoki koordinatorning a’zolik arizasi: o‘xshash a’zo bor.' }, overrideAccess: true })
        return { n: 'tekshir' }
      }
      const a = await p.create({ collection: 'memberships', data: { ...malumot, ...(await yangiGuvohnoma(p, birthDate, malumot)), status: 'qabul' }, overrideAccess: true })
      return { n: 'berildi', azo: a.id }
    })
    if (r.azo) void guvohnomaYubor(r.azo, 'Tabriklaymiz! Siz O‘zbekiston yoshlar ittifoqi a’zosisiz.', 'azo', true).catch((e) => logError('rahbar-azolik', e))
    if (r.n === 'tekshir' && surat) void xabarBer(chat, 'A’zolik arizangiz Kengashga yuborildi. Ma’lumotlaringiz tekshirilgach, natija shu yerga keladi.')
    return r.n
  } catch (e) {
    await suratOchir(surat)
    throw e
  }
}
