'use server'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { isVazifa, KIMGA, type Kimga, VAZIFA } from '@/lib/tadbir/ball'
import { idsi, keldi, tadbirOl, tokenEgasi, yangiSir } from '@/lib/tadbir/baza'
import { shaxsiyOqi, yangiToken } from '@/lib/tadbir/kod'
import { navbatXabari, ozgarishBelgila, ozgarishXabari, taklifTarqat, taklifVaqti } from '@/lib/tadbir/xabar'
import { telefonNorm } from '@/lib/telefon'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Meet } from '@/payload-types'

import { getUser } from './auth'
import { isId, str } from './guard'
import { after, revalidatePath } from './keyin'
import { birmaBir } from '@/lib/guvohnoma/takror'

import { parolsiz, ruxsatYoq } from './ruxsat'
import { ekran, taklifSoni } from './tadbir'

export type R = { ok: boolean; message: string; id?: number }
const xato = (message: string): R => ({ ok: false, message })

/** Tadbirni administrator va operator yuritadi; davomatni ham ular belgilaydi */
async function amal(f: (kim: string) => Promise<R>): Promise<R> {
  const user = await getUser()
  if (!user || (user.role !== 'admin' && user.role !== 'operator')) return xato(await ruxsatYoq())
  try {
    const r = await f(user.name || 'Kengash xodimi')
    revalidatePath('/boshqaruv/tadbirlar', 'layout')
    return r
  } catch (e) {
    logError('tadbir-panel', e)
    return xato('Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}
const bilan = (id: number, f: (t: Meet, kim: string) => Promise<R>) =>
  amal(async (kim) => {
    const t = isId(id) ? await tadbirOl(id) : null
    return t ? f(t, kim) : xato('Tadbir topilmadi.')
  })
const TUGAGAN = 'Tadbir yakunlangan yoki bekor qilingan.'
const tugagan = (t: Meet) => t.status === 'yakunlandi' || t.status === 'bekor'

export type Shakl = { title: string; text: string; kun: string; boshi: string; oxiri: string; place: string; map: string; audience: string; places: string[]; limit: string; friends: boolean }
function oqi(x: Shakl): { xato: string } | { data: Pick<Meet, 'title' | 'text' | 'start' | 'end' | 'place' | 'map' | 'audience' | 'places' | 'limit' | 'friends'> } {
  const [title, place, map] = [str(x?.title, 200).trim(), str(x?.place, 200).trim(), str(x?.map, 500).trim()]
  if (title.length < 5) return { xato: 'Tadbir nomini yozing.' }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str(x.kun, 10)) || !/^\d{2}:\d{2}$/.test(str(x.boshi, 5)) || !/^\d{2}:\d{2}$/.test(str(x.oxiri, 5))) return { xato: 'Sana va vaqtni to‘liq kiriting.' }
  const [start, end] = [x.boshi, x.oxiri].map((v) => new Date(`${x.kun}T${v}:00+05:00`))
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return { xato: 'Tugash vaqti boshlanishidan keyin bo‘lsin.' }
  if (place.length < 3) return { xato: 'Tadbir joyini yozing.' }
  if (map && !/^https:\/\/\S+$/.test(map)) return { xato: 'Xarita havolasi https:// bilan boshlansin.' }
  if (!Object.hasOwn(KIMGA, str(x.audience, 20))) return { xato: 'Kimlar uchun ekanini tanlang.' }
  const places = Array.isArray(x.places) ? x.places.map((p) => str(p, 200)).filter(Boolean).slice(0, 200) : []
  if (x.audience === 'tashkilot' && !places.length) return { xato: 'Kamida bitta tashkilotni tanlang.' }
  const limit = str(x.limit, 6).trim()
  if (limit && !(Number.isInteger(Number(limit)) && Number(limit) > 0)) return { xato: 'Joylar sonini butun son bilan yozing yoki bo‘sh qoldiring.' }
  return { data: { title, text: str(x.text, 3000).trim(), start: start.toISOString(), end: end.toISOString(), place, map: map || null, audience: x.audience as Kimga, places, limit: limit ? Number(limit) : null, friends: x.friends === true } }
}
export async function tadbirSaqla(id: number, x: Shakl): Promise<R> {
  const s = oqi(x)
  if ('xato' in s) return xato(s.xato)
  if (!id)
    return amal(async (kim) => {
      if (new Date(s.data.end) < new Date()) return xato('Tadbir vaqti o‘tib ketgan.')
      const t = await (await db()).create({ collection: 'meets', data: { ...s.data, status: 'qoralama', secret: yangiSir(), by: kim }, overrideAccess: true })
      return { ok: true, message: 'Tadbir saqlandi. Ro‘yxatni ochsangiz, a’zolar uni kabinetida ko‘radi.', id: t.id }
    })
  return bilan(id, async (t) => {
    if (tugagan(t)) return xato(TUGAGAN)
    const vaqt = t.start !== s.data.start || t.end !== s.data.end || t.place !== s.data.place
    await (await db()).update({ collection: 'meets', id, data: s.data, overrideAccess: true })
    if (t.status !== 'qoralama') {
      if (vaqt) await ozgarishBelgila(id, t.start !== s.data.start)
      after(async () => {
        const y = await tadbirOl(id)
        if (y) await navbatXabari(y) // joylar soni oshirilgan bo‘lishi mumkin: avval navbatdagilar o‘tadi
        if (vaqt) await ozgarishXabari(id)
      })
    }
    return { ok: true, message: vaqt && t.status !== 'qoralama' ? 'Saqlandi, yozilganlarga vaqt yoki joy o‘zgargani aytiladi.' : 'Saqlandi.', id }
  })
}
export async function royxatHolati(id: number, ochiq: boolean): Promise<R> {
  return bilan(id, async (t) => {
    if (tugagan(t)) return xato(TUGAGAN)
    await (await db()).update({ collection: 'meets', id, data: { status: ochiq === true ? 'ochiq' : 'yopiq' }, overrideAccess: true })
    return { ok: true, message: ochiq === true ? 'Ro‘yxat ochildi: tadbir a’zolar kabinetida ko‘rinadi.' : 'Ro‘yxat yopildi: endi yangi odam yozilmaydi.' }
  })
}
/** Tarqatishdan oldin xodim necha kishiga borishini ko‘radi */
export async function taklifHisobi(id: number): Promise<{ soni: number }> {
  let soni = 0
  await bilan(id, async (t) => ((soni = await taklifSoni(t)), { ok: true, message: '' }))
  return { soni }
}
export async function taklifYubor(id: number): Promise<R> {
  return bilan(id, async (t) => {
    const rad = await parolsiz()
    if (rad) return xato(rad)
    if (t.status !== 'ochiq') return xato('Avval ro‘yxatni oching.')
    if (new Date(t.start) < new Date()) return xato('Tadbir boshlangan, taklif yuborilmaydi.')
    const r = await (await drizzle()).execute(sql`UPDATE "meets" SET "invite_at" = now(), "invite_done" = false, "updated_at" = now() WHERE "id" = ${id} AND ("invite_at" IS NULL OR "invite_done" = true) RETURNING "id"`)
    if (!r.rows.length) return xato('Taklif hozir yuborilmoqda.')
    after(() => taklifTarqat(id))
    return { ok: true, message: taklifVaqti() ? 'Taklif yuborilmoqda. Avval olganlarga qayta bormaydi.' : 'Taklif soat 9:00 dan yuboriladi: kechasi xabar bormaydi.' }
  })
}
export async function tadbirBekor(id: number, sabab: string): Promise<R> {
  const s = str(sabab, 500).trim()
  if (s.length < 5) return xato('Sababini yozing: u yozilganlarga yuboriladi.')
  return bilan(id, async (t) => {
    if (tugagan(t)) return xato(TUGAGAN)
    await (await db()).update({ collection: 'meets', id, data: { status: 'bekor', sabab: s }, overrideAccess: true })
    if (t.status !== 'qoralama') {
      await ozgarishBelgila(id)
      after(() => ozgarishXabari(id))
    }
    return { ok: true, message: 'Tadbir bekor qilindi, yozilganlarga xabar yuboriladi.' }
  })
}

async function odam(id: number, f: (t: Meet, kim: string) => Promise<R>): Promise<R> {
  return amal(async (kim) => {
    const p = isId(id) ? await (await db()).findByID({ collection: 'meet-people', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    const t = p && (await tadbirOl(idsi(p.meet) ?? 0))
    if (!t) return xato('Qatnashchi topilmadi.')
    if (tugagan(t)) return xato(TUGAGAN)
    return f(t, kim)
  })
}
export async function kelganiniBelgila(id: number, bor: boolean): Promise<R> {
  return odam(id, async (t, kim) => {
    if (new Date(t.start).getTime() - 2 * 3600_000 > Date.now()) return xato('Davomat tadbir boshlanishidan 2 soat oldin ochiladi.')
    if (bor === true) await keldi({ id }, 'qolda', kim)
    else await (await db()).update({ collection: 'meet-people', id, data: { cameAt: null, cameHow: null, cameBy: null, role: 'qatnashchi', hours: null }, overrideAccess: true })
    return { ok: true, message: bor === true ? 'Keldi deb belgilandi.' : 'Belgi olib tashlandi.' }
  })
}
export async function vazifaBelgila(id: number, vazifa: string, soat: number): Promise<R> {
  if (!isVazifa(vazifa)) return xato('Vazifani tanlang.')
  if (typeof soat !== 'number' || !(soat >= 0 && soat <= 24)) return xato('Soat 0 dan 24 gacha bo‘lsin.')
  return odam(id, async () => {
    await (await db()).update({ collection: 'meet-people', id, data: { role: vazifa, hours: vazifa === 'volontyor' ? soat || null : null }, overrideAccess: true })
    return { ok: true, message: `Saqlandi: ${VAZIFA[vazifa].t.toLowerCase()}.` }
  })
}
export async function skanerHuquqi(id: number, bor: boolean): Promise<R> {
  return odam(id, async () => {
    await (await db()).update({ collection: 'meet-people', id, data: { scanner: bor === true }, overrideAccess: true })
    return { ok: true, message: bor === true ? 'Endi bu odam o‘z telefonidan davomat ola oladi.' : 'Davomat olish huquqi olindi.' }
  })
}
/** Telefonsiz yoki Telegramsiz kelgan odam */
export async function qolda(id: number, x: { ism: string; joy: string; tel: string }): Promise<R> {
  const [ism, joy] = [str(x?.ism, 120).trim(), str(x?.joy, 160).trim()]
  if (ism.split(/\s+/).length < 2) return xato('Familiya va ismini yozing.')
  const tel = str(x?.tel, 30).trim()
  if (tel && !telefonNorm(tel)) return xato('Telefon raqamini to‘g‘ri kiriting yoki bo‘sh qoldiring.')
  return bilan(id, async (t, kim) => {
    if (tugagan(t)) return xato(TUGAGAN)
    const token = yangiToken()
    const p = await (await db()).create({ collection: 'meet-people', data: { meet: t.id, key: `${t.id}:q:${token}`, token, name: ism, place: joy, phone: tel ? telefonNorm(tel) : null, status: 'boradi', answeredAt: new Date().toISOString(), role: 'qatnashchi' }, overrideAccess: true })
    if (new Date(t.start).getTime() - 2 * 3600_000 < Date.now()) await keldi(p, 'qolda', kim)
    return { ok: true, message: `${ism} ro‘yxatga qo‘shildi.` }
  })
}
/** Xodim telefonidan skanerlash (bot ichidagi panelda) */
export async function xodimSkaneri(id: number, matn: string): Promise<R & { ism?: string; joy?: string; takror?: boolean }> {
  return bilan(id, async (t, kim) => {
    if (tugagan(t)) return xato(TUGAGAN)
    const p = await tokenEgasi(shaxsiyOqi(str(matn, 60)) ?? '')
    if (!p || idsi(p.meet) !== t.id) return xato('Bu kod shu tadbirga tegishli emas.')
    const r = await keldi(p, 'qr', kim)
    return { ok: true, message: r.yangi ? 'Keldi deb belgilandi' : 'Avval belgilangan', ism: p.name ?? '', joy: p.place ?? '', takror: !r.yangi }
  })
}
export async function ekranKodi(id: number) {
  const user = await getUser()
  return user && (user.role === 'admin' || user.role === 'operator') && isId(id) ? ekran(id) : null
}

/** Yakunlash: volontyorlik soatlari daftarchaga o‘tadi, davomat muhrlanadi. Ikki marta bosilsa ham soat bir marta qo‘shiladi */
export async function tadbirYakunla(id: number): Promise<R> {
  return bilan(id, async (t, kim) => {
    if (tugagan(t)) return xato(TUGAGAN)
    if (new Date(t.end) > new Date()) return xato('Tadbir hali tugamagan.')
    const d = await drizzle()
    const p = await db()
    const soatli = await d.execute(sql`SELECT p."id", p."hours", v."id" v FROM "meet_people" p JOIN LATERAL (SELECT "id" FROM "volunteers" WHERE "tg_chat_id" = p."chat_id" AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL ORDER BY "id" DESC LIMIT 1) v ON true
      WHERE p."meet_id" = ${id} AND p."role" = 'volontyor' AND p."came_at" IS NOT NULL AND p."hours" > 0 AND COALESCE(p."hours_added", false) = false`)
    let soni = 0
    for (const x of soatli.rows) {
      const band = await d.execute(sql`UPDATE "meet_people" SET "hours_added" = true WHERE "id" = ${Number(x.id)} AND COALESCE("hours_added", false) = false RETURNING "id"`)
      if (!band.rows.length) continue
      try {
        // boshqa xodim shu paytda soat qo‘shsa yoki guvohnomani bekor qilsa, bittasi yo‘qolib qolmasin
        await birmaBir(async () => {
        const v = await p.findByID({ collection: 'volunteers', id: Number(x.v), depth: 0, overrideAccess: true })
        await p.update({ collection: 'volunteers', id: v.id, data: { hours: [...(v.hours ?? []), { date: new Date(new Date(t.start).getTime() + 5 * 3600_000).toISOString().slice(0, 10), title: t.title.slice(0, 160), task: 'Volontyorlik', hours: Number(x.hours), by: kim }] }, overrideAccess: true })
        })
        soni++
      } catch (e) {
        await d.execute(sql`UPDATE "meet_people" SET "hours_added" = false WHERE "id" = ${Number(x.id)}`)
        throw e
      }
    }
    const qoldi = Number((await d.execute(sql`SELECT count(*) n FROM "meet_people" WHERE "meet_id" = ${id} AND "role" = 'volontyor' AND "came_at" IS NOT NULL AND "hours" > 0 AND COALESCE("hours_added", false) = false`)).rows[0].n)
    await p.update({ collection: 'meets', id, data: { status: 'yakunlandi' }, overrideAccess: true })
    return { ok: true, message: `Tadbir yakunlandi${soni ? `, ${soni} ta volontyorning soati daftarchasiga qo‘shildi` : ''}.${qoldi ? ` Volontyorlik guvohnomasi yo‘q qatnashchilar: ${qoldi} ta, ularning soati faqat tadbir ro‘yxatida qoldi.` : ''}` }
  })
}
