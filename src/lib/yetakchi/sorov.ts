import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { ottTuri, qisqaNom } from '@/lib/guvohnoma/kengash-nomi'
import { lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali } from '@/lib/guvohnoma/muddat'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { LeaderRequest, Officer } from '@/payload-types'

import type { Farq } from './malumot'

/** Yetakchining o‘z OTTidagi koordinatori (guvohnomasi berilgan) */
export async function koordinatorTop(y: Officer, id: number): Promise<Officer | null> {
  if (!Number.isSafeInteger(id) || id < 1) return null
  const o = await (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  return o && o.place === y.place && YETAKCHI_KORADI.includes(o.post) && o.status === 'qabul' && o.certNo && guvohnomaHolati(o, bugunSana()) === 'haqiqiy' ? o : null
}

export type Koordinator = { id: number; ott: string; jins: string; saylangan: string; sahifaSurati: number | null; ism: string; familiya: string; ismi: string; otasi: string; tur: string; post: string; nom: string; yonalish: string; fakultet: string; kurs: string; talim: string; raqam: string; sana: string; surat: boolean; saytda: boolean; yoziladi: boolean; muallif: boolean; kutmoqda: string }
/** Guvohnomasi amaldagi koordinatorlar va ular bo‘yicha kutayotgan so‘rov */
export async function koordinatorlarim(y: Officer): Promise<Koordinator[]> {
  const payload = await db()
  const [r, s] = await Promise.all([
    payload.find({ collection: 'officers', where: { and: [{ place: { equals: y.place } }, { post: { in: [...YETAKCHI_KORADI] } }, { status: { equals: 'qabul' } }, { certNo: { exists: true } }] }, sort: 'name', limit: 500, depth: 0, pagination: false, overrideAccess: true }),
    payload.find({ collection: 'leader-requests', where: { and: [{ place: { equals: y.place } }, { status: { equals: 'kutmoqda' } }] }, limit: 200, depth: 0, pagination: false, overrideAccess: true }),
  ])
  const TARTIB = { yonalish: 0, fakultet: 1, fakyonalish: 2 } as Record<string, number>
  return r.docs
    .filter((o) => guvohnomaHolati(o, bugunSana()) === 'haqiqiy')
    .sort((a, b) => TARTIB[a.post] - TARTIB[b.post])
    .map((o) => {
      const k = s.docs.find((x) => x.target === o.id)
      return { id: o.id, ott: ottTuri(o.place), jins: o.gender ?? '', saylangan: o.appointedAt, sahifaSurati: typeof o.pagePhoto === 'number' ? o.pagePhoto : null, ism: o.name, familiya: o.lastName, ismi: o.firstName, otasi: o.patronymic ?? '', tur: lavozim(o.post).t, post: o.post, nom: o.post === 'yonalish' ? (o.direction ?? '') : qisqaNom(o), yonalish: o.direction ?? '', fakultet: o.faculty ?? '', kurs: o.course ?? '', talim: o.major ?? '', raqam: o.certNo ?? '', sana: nuqtali(o.appointedAt), surat: !!o.photo, saytda: !!o.publish, yoziladi: !!o.tgChat, muallif: !!o.muallif, kutmoqda: k ? (k.kind === 'chiqarish' ? 'Tarkibdan chiqarish so‘rovi Kengashda' : 'O‘zgartirish so‘rovi Kengashda') : '' }
    })
}

/** Bitta odam bo‘yicha bir vaqtda bitta so‘rov: avvalgisi ko‘rib chiqilgunga qadar yangisi ochilmaydi */
export async function sorovOch(y: Officer, target: Officer, kind: LeaderRequest['kind'], data: Farq[], o: { note?: string; photo?: number } = {}): Promise<boolean> {
  return (await drizzle()).transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`yetakchi-sorov:${target.id}`}))`)
    const bor = await tx.execute(sql`SELECT 1 FROM "leader_requests" WHERE "target_id" = ${target.id} AND "status" = 'kutmoqda' LIMIT 1`)
    if (bor.rows.length) return false
    await tx.execute(sql`INSERT INTO "leader_requests" ("kind", "status", "place", "leader_id", "target_id", "target_name", "data", "photo_id", "note", "updated_at", "created_at")
      VALUES (${kind}::"enum_leader_requests_kind", 'kutmoqda', ${y.place}, ${y.id}, ${target.id}, ${target.name}, ${JSON.stringify(data)}::jsonb, ${o.photo ?? null}, ${o.note || null}, now(), now())`)
    return true
  })
}

/** Darhol bajarilgan o‘zgarish ham jurnalda qoladi: Kengash kim, nimani, qachon almashtirganini ko‘radi */
export async function jurnal(y: Officer, target: Officer, kind: LeaderRequest['kind'], data: Farq[], eskiSurat?: number): Promise<void> {
  await (await db()).create({ collection: 'leader-requests', data: { kind, status: 'bajarildi', place: y.place, leader: y.id, target: target.id, targetName: target.name, data, photo: eskiSurat }, overrideAccess: true })
}

export async function kutayotganSorov(target: number): Promise<LeaderRequest | null> {
  return (await (await db()).find({ collection: 'leader-requests', where: { and: [{ target: { equals: target } }, { status: { equals: 'kutmoqda' } }] }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}
export async function oxirgiJavob(target: number): Promise<LeaderRequest | null> {
  return (await (await db()).find({ collection: 'leader-requests', where: { and: [{ target: { equals: target } }, { status: { in: ['qabul', 'rad'] } }] }, sort: '-decidedAt', limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0] ?? null
}

/**
 * Yetakchi yoki koordinatorning Kengash oxirgi marta ko‘rgan ismi. Yetakchi qilgan tuzatishlar shu ism bilan solishtiriladi: oz-ozdan
 * o‘zgartirib, guvohnomani boshqa odam nomiga o‘tkazib bo‘lmaydi. Kengash ismni panelda o‘zi tuzatgan bo‘lsa, o‘shanisi asos bo‘ladi.
 */
export async function asosiyIsm(y: Officer): Promise<{ lastName: string; firstName: string }> {
  const r = await (await db()).find({ collection: 'leader-requests', where: { and: [{ target: { equals: y.id } }, { kind: { in: ['yetakchi', 'koordinator'] } }, { status: { in: ['bajarildi', 'qabul'] } }] }, sort: 'id', limit: 500, depth: 0, pagination: false, overrideAccess: true })
  const asl = (k: 'lastName' | 'firstName') => {
    let asos: string | null = null
    let songi: string | null = null
    for (const x of r.docs) {
      const d = (Array.isArray(x.data) ? (x.data as Farq[]) : []).find((f) => f.k === k)
      if (!d) continue
      // faqat shu maydonning o‘zi tasdiqlangan qaror hisobga olinadi: OTT almashgani ismni yangidan tasdiqlamaydi
      if (x.status === 'qabul') asos = d.yangi
      // zanjir uzilgan: orada Kengash tuzatgan
      else if (asos === null || d.eski !== songi) asos = d.eski
      songi = d.yangi
    }
    return asos && songi === y[k] ? asos : y[k]
  }
  return { lastName: asl('lastName'), firstName: asl('firstName') }
}
