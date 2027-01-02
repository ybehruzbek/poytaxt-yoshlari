'use server'

import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { orinEgasi as orinBand } from '@/lib/yetakchi/tuzatish'
import { qulfdaYangila } from '@/lib/qulf'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import { birIsm, type Farq, ottYozuvi, saytdaOzi } from '@/lib/yetakchi/malumot'
import type { LeaderRequest, Officer } from '@/payload-types'

import { after, revalidatePath } from './keyin'
import { getPayloadClient, getUser } from './auth'
import { isId, str } from './guard'
import { bekorQil } from './officer-actions'
import { ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })
const ruxsat = async () => xato(await ruxsatYoq('Bu amal faqat administratorga ruxsat etilgan.'))
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'
const idOl = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))
const refresh = () => {
  revalidatePath('/boshqaruv/yetakchi-kabinetlari')
  revalidatePath(KENGASH, 'page')
}
const kalit = (s: string | null | undefined) => (s ?? '').toLocaleLowerCase('uz').replace(/fakulteti/g, '').replace(/[^\p{L}\p{N}]/gu, '')

/** So‘rovni bitta amal bilan band qiladi: ikki administrator bir vaqtda qaror qilmaydi */
async function band(id: number, status: 'qabul' | 'rad', by: string, answer: string | null): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "leader_requests" SET "status" = ${status}::"enum_leader_requests_status", "decided_by" = ${by}, "decided_at" = now(), "answer" = ${answer}, "updated_at" = now() WHERE "id" = ${id} AND "status" = 'kutmoqda' RETURNING "id"`)
  return r.rows.length > 0
}
const ochib = (id: number) => drizzle().then((d) => d.execute(sql`UPDATE "leader_requests" SET "status" = 'kutmoqda', "decided_by" = NULL, "decided_at" = NULL WHERE "id" = ${id}`))

/** Yetakchi o‘tayotgan OTTda boshqa amaldagi yetakchi bormi. Koordinatorlar soni cheklanmaydi */
async function orinEgasi(o: Officer, y: Partial<Officer>): Promise<string | null> {
  if (o.post !== 'yetakchi') return null
  const n = { ...o, ...y }
  const r = await (await getPayloadClient()).find({ collection: 'officers', where: { and: [{ id: { not_equals: o.id } }, { place: { equals: n.place } }, { post: { equals: n.post } }, { status: { equals: 'qabul' } }] }, limit: 300, depth: 0, pagination: false, overrideAccess: true })
  const b = r.docs.find((x) => guvohnomaHolati(x, bugunSana()) === 'haqiqiy' && kalit(x.unit) === kalit(n.unit))
  return b ? `${b.name}, ${b.certNo}` : null
}

export async function sorovTasdiq(id: number): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  if (!isId(id)) return xato('Noto‘g‘ri so‘rov.')
  const payload = await getPayloadClient()
  const s = (await payload.findByID({ collection: 'leader-requests', id, depth: 0, overrideAccess: true, disableErrors: true })) as LeaderRequest | null
  const target = idOl(s?.target)
  const o = target ? await payload.findByID({ collection: 'officers', id: target, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!s || s.status !== 'kutmoqda') return xato('So‘rov allaqachon ko‘rib chiqilgan.')
  if (!o?.certNo || guvohnomaHolati(o, bugunSana()) !== 'haqiqiy') return xato('Guvohnomasi amalda emas. So‘rovni rad eting.')
  const f = (Array.isArray(s.data) ? s.data : []) as Farq[]
  const yangi: Partial<Officer> = {}
  if (s.kind === 'yetakchi' || s.kind === 'koordinator') {
    // faqat shu maydonlar: bazadagi yozuvda boshqa kalit bo‘lsa ham qo‘llanmaydi
    const mumkin = s.kind === 'yetakchi' ? ['lastName', 'firstName', 'patronymic', 'place'] : ['lastName', 'firstName', 'patronymic', 'direction', 'faculty', ...(s.egasi ? ['course', 'major'] : [])]
    // so‘rov yuborilgandan keyin ma’lumot o‘zgargan bo‘lsa, eskirgan so‘rov tasdiqlanmaydi
    if (f.some((x) => mumkin.includes(x.k) && (x.eski ?? '').trim() !== String(o[x.k as keyof Officer] ?? '').replace(/\s+/g, ' ').trim())) return xato('So‘rov yuborilgandan keyin ma’lumot o‘zgargan. Uni rad eting, yetakchi qayta yuboradi.')
    for (const x of f) if (mumkin.includes(x.k)) Object.assign(yangi, { [x.k]: x.yangi || null })
    if (yangi.place && !(await kengashOttlari()).includes(yangi.place)) return xato('Bunday oliy ta’lim tashkiloti ro‘yxatda yo‘q.')
    const n = { ...o, ...yangi }
    yangi.name = [n.lastName, n.firstName, n.patronymic].filter(Boolean).join(' ')
    if (s.kind === 'koordinator') yangi.unit = o.post === 'yonalish' ? n.direction : o.post === 'fakultet' ? n.faculty : [n.direction, n.faculty].filter(Boolean).join(', ')
    // Kengash yangi ismni ko‘rib tasdiqladi: keyingi tuzatishlar shu bilan solishtiriladi
    if (yangi.lastName || yangi.firstName) yangi.tasdiqIsm = null
    if (s.photo) yangi.photo = idOl(s.photo)
    const kim = await orinEgasi(o, yangi)
    if (kim) return xato(`Bu OTTda amaldagi yetakchi bor: ${kim}. Avval uning guvohnomasini bekor qiling.`)
  }
  if (!(await band(id, 'qabul', user.name, null))) return xato('So‘rov allaqachon ko‘rib chiqilgan.')
  try {
    const chat = idOl(o.tgChat)
    if (s.kind === 'chiqarish') {
      const r = await bekorQil(o.id, true)
      if (!r.ok) return (await ochib(id), r)
    } else if (s.kind === 'biriktirish') {
      const ott = await ottYozuvi(o.place)
      if (!ott) return (await ochib(id), xato('Saytda bu oliy ta’lim tashkiloti yozuvi topilmadi.'))
      // avvalgi yozuv har doim jurnalda qoladi: xato bo‘lsa, qaytariladi
      await payload.update({ collection: 'leader-requests', id, data: { data: [...f, { k: 'avvalgi', t: 'Avvalgi yozuv', eski: JSON.stringify({ ...ott.leader, img: idOl(ott.leader?.img as number | { id: number } | null) }), yangi: '' }] }, overrideAccess: true })
      if (saytdaOzi(ott.leader?.name ?? '', o.name)) {
        // shu odamning o‘zi, ismi boshqacha yozilgan: surati va ma’lumoti o‘chmaydi
        await payload.update({ collection: 'otts', id: ott.id, locale: 'uz', data: { leader: { ...ott.leader, img: idOl(ott.leader?.img as number | { id: number } | null), name: o.name } }, overrideAccess: true })
      } else {
        // boshqa odam: sahifa yangi yetakchi nomida bo‘sh ochiladi
        const [y, m, k] = o.appointedAt.split('-')
        await payload.update({ collection: 'otts', id: ott.id, locale: 'uz', data: { leader: { name: o.name, slug: null, img: null, role: o.course || null, spec: o.major || null, phone: null, email: null, telegram: null, instagram: null, facebook: null, about: null, elected: `${k}.${m}.${y}`, members: null, reception: null, achievements: [] } }, overrideAccess: true })
      }
      if (chat) after(() => xabarBer(chat, 'Saytdagi yetakchi sahifasi Sizga biriktirildi. Uni kabinetingizdagi “Saytdagi sahifam” bo‘limida to‘ldiring.'))
    } else {
      if (!(await qulfdaYangila('officers', o.id, yangi, sql`"status" = 'qabul' AND "cert_revoked_at" IS NULL AND "updated_at" = ${o.updatedAt}::timestamptz`, async (tx) => {
        // guvohnoma berish bilan umumiy navbat: ikki kishi bir vaqtda bitta OTTga yetakchi bo‘lib qolmasin
        for (const p of [...new Set([o.place, yangi.place ?? o.place])].sort()) await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`officers:${p}`}))`)
        return !yangi.place || !(await orinBand(tx, o.id, yangi.place, o.post, String(yangi.unit ?? o.unit ?? '')))
      }))) return (await ochib(id), xato('Ma’lumot shu orada o‘zgargan yoki guvohnoma bekor qilingan. Sahifani yangilang.'))
      // saytdagi sahifada shu odam turgan bo‘lsa, ismi u yerda ham yangilanadi
      if (s.kind === 'yetakchi' && yangi.name !== o.name && !yangi.place) {
        const ott = await ottYozuvi(o.place)
        if (ott && birIsm(ott.leader?.name ?? '', o.name)) await payload.update({ collection: 'otts', id: ott.id, locale: 'uz', data: { leader: { ...ott.leader, img: idOl(ott.leader?.img as number | { id: number } | null), name: yangi.name } }, overrideAccess: true })
      }
      if (chat)
        after(async () => {
          await guvohnomaOchir(chat, o.certNo!, 'yangilandi')
          await guvohnomaYubor(o.id, 'Ma’lumotlaringiz yangilandi. Guvohnoma raqamingiz o‘zgarmadi.', 'rahbar')
        })
    }
    after(() => guruhdaBelgila([`ysorov:${id}`], 'Tasdiqlandi'))
    refresh()
    return { ok: true, message: 'So‘rov tasdiqlandi' }
  } catch (e) {
    logError('yetakchi-sorov', e)
    await ochib(id).catch(() => null)
    return xato('Bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

export async function sorovRad(id: number, sababIn: string): Promise<R> {
  const user = await getUser()
  if (user?.role !== 'admin') return ruxsat()
  const sabab = str(sababIn, 300).replace(/\s+/g, ' ').trim()
  if (!isId(id)) return xato('Noto‘g‘ri so‘rov.')
  if (sabab.length < 5) return xato('Sababini yozing: u yetakchiga yuboriladi.')
  const payload = await getPayloadClient()
  const s = await payload.findByID({ collection: 'leader-requests', id, depth: 1, overrideAccess: true, disableErrors: true })
  if (!s || !(await band(id, 'rad', user.name, sabab))) return xato('So‘rov allaqachon ko‘rib chiqilgan.')
  const photo = idOl(s.photo)
  if (photo) await payload.delete({ collection: 'membership-photos', id: photo, overrideAccess: true }).catch(() => null)
  // koordinatorning o‘zi so‘ragan bo‘lsa, javob unga boradi
  const kim = s.egasi ? s.target : s.leader
  const chat = kim && typeof kim === 'object' ? idOl(kim.tgChat) : null
  if (chat) after(() => xabarBer(chat, `So‘rovingiz rad etildi: ${s.targetName}.\nSababi: ${sabab.replace(/\.$/, '')}.`))
  after(() => guruhdaBelgila([`ysorov:${id}`], 'Rad etildi'))
  refresh()
  return { ok: true, message: 'So‘rov rad etildi' }
}
