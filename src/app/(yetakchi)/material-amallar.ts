'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { after } from 'next/server'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { amaldagi } from '@/lib/guvohnoma/rahbar'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { sessiyaEgasi, sessiyaYetakchisi } from '@/lib/guvohnoma/yetakchi-sessiya'
import { logError } from '@/lib/log-error'
import { etirozOxiri, reyting } from '@/lib/material/holat'
import { holatOt, jurnal, type Kim, materialTop, mazmunSaqla, rasmTayyorla, tashkilotga, yubor } from '@/lib/material/oqim'
import { davrKaliti } from '@/lib/material/reyting'
import { CHEK, ishMuddati, isTur, type Mazmun, type Rasm, tahrirlanadi } from '@/lib/material/tur'
import { materialYoqilgan, OCHIQ } from '@/lib/material/yoqilgan'
import { qulfdaYangila } from '@/lib/qulf'
import { rateLimited } from '@/lib/rate-limit'
import { db } from '@/lib/tgchat/yozish'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { koordinatorTop } from '@/lib/yetakchi/sorov'
import type { Officer, OrgMaterial } from '@/payload-types'

type R = { ok: boolean; message: string; id?: number }
const xato = (message: string): R => ({ ok: false, message })
const kim = (y: Officer): Kim => ({ tomon: 'tashkilot', ism: y.name })

async function amal(f: (y: Officer) => Promise<R>, yangilash = true): Promise<R> {
  try {
    const y = await sessiyaEgasi()
    if (!y) return xato('Kabinetga qayta kiring.')
    if (!(await materialYoqilgan())) return xato(OCHIQ)
    if (rateLimited(String(y.id), 'material')) return xato('Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    const r = await f(y)
    if (r.ok && yangilash) revalidatePath('/[locale]/yetakchi', 'layout')
    return r
  } catch (e) {
    logError('material', e)
    return xato('Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.')
  }
}
/** Faqat o‘z tashkilotining materiali */
const meniki = async (y: Officer, id: number): Promise<OrgMaterial | null> => {
  const m = await materialTop(id)
  return m?.place === y.place ? m : null
}

export async function materialOch(tur: string): Promise<R> {
  if (!isTur(tur)) return xato('Material turini tanlang.')
  return amal(async (y) => {
    const payload = await db()
    const bosh = await payload.count({ collection: 'org-materials', where: { and: [{ place: { equals: y.place } }, { status: { equals: 'qoralama' } }] }, overrideAccess: true })
    if (bosh.totalDocs >= 30) return xato('Qoralamalar ko‘payib ketgan (30 ta). Keraksizlarini o‘chiring.')
    const m = await payload.create({ collection: 'org-materials', data: { kind: tur, status: 'qoralama', place: y.place, createdBy: y.id, authorName: y.name }, overrideAccess: true })
    await jurnal(m.id, kim(y), 'Qoralama ochdi')
    return { ok: true, message: '', id: m.id }
  })
}

const satr = (x: unknown, max: number) => (typeof x === 'string' ? x.replace(/\r/g, '').slice(0, max) : '')
/** Brauzerdan kelgan mazmun: uzunligi, alifbosi va rasmlarning shu tashkilotga tegishliligi tekshiriladi */
async function mazmunQabul(place: string, material: number, x: unknown): Promise<Mazmun> {
  const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>
  const t = (k: keyof typeof CHEK) => toJoriyAlifbo(satr(o[k], CHEK[k]))
  const sana = typeof o.eventDate === 'string' && !Number.isNaN(Date.parse(o.eventDate)) ? new Date(o.eventDate).toISOString() : ''
  const xom = (Array.isArray(o.photos) ? o.photos : []).slice(0, CHEK.rasm) as Rasm[]
  const ids = xom.map((p) => Number(p?.id)).filter((n) => Number.isSafeInteger(n) && n > 0)
  const bor = new Set(ids.length ? (await (await db()).find({ collection: 'org-photos', where: { and: [{ id: { in: ids } }, { place: { equals: place } }] }, limit: 50, depth: 0, pagination: false, overrideAccess: true })).docs.map((d) => d.id) : [])
  // rasm bitta materialga tegishli: boshqa materialnikini biriktirib bo‘lmaydi
  if (bor.size) {
    const boshqa = await (await db()).find({ collection: 'org-materials', where: { and: [{ id: { not_equals: material } }, { 'photos.photo': { in: [...bor] } }] }, limit: 100, depth: 0, pagination: false, overrideAccess: true })
    for (const m of boshqa.docs) for (const p of m.photos ?? []) bor.delete(p.photo as number)
  }
  const photos = [...new Map(xom.filter((p) => bor.has(Number(p?.id))).map((p) => [Number(p.id), { id: Number(p.id), alt: toJoriyAlifbo(satr(p.alt, CHEK.alt)) }])).values()]
  return { title: t('title').replace(/\s+/g, ' ').trimStart(), excerpt: t('excerpt'), body: t('body'), eventDate: sana, eventPlace: t('eventPlace'), albumType: satr(o.albumType, 20), video: satr(o.video, 200).trim(), authorName: t('authorName'), photos, rozi: o.rozi === true, huquq: o.huquq === true, togri: o.togri === true, voyaga: o.voyaga === true }
}

/** Avtomatik saqlash: yozayotganda har bir necha soniyada chaqiriladi */
export async function materialSaqla(id: number, x: unknown): Promise<R> {
  return amal(async (y) => {
    const m = await meniki(y, id)
    if (!m || !tahrirlanadi(m.status)) return xato('Bu material hozir tahrirlanmaydi.')
    return (await mazmunSaqla(id, await mazmunQabul(y.place, id, x), ['qoralama', 'qaytarildi'])) ? { ok: true, message: 'Saqlandi' } : xato('Material shu orada yuborilgan.')
  }, false)
}

export async function materialYubor(id: number, x: unknown): Promise<R> {
  return amal(async (y) => {
    const m = await meniki(y, id)
    if (!m || !tahrirlanadi(m.status)) return xato('Material allaqachon yuborilgan.')
    if (!(await mazmunSaqla(id, await mazmunQabul(y.place, id, x), ['qoralama', 'qaytarildi']))) return xato('Material shu orada yuborilgan.')
    if (!amaldagi(y)) {
      // muallif tayyorlaydi, Kengashga yetakchi yuboradi
      await qulfdaYangila('org-materials', id, { ready: true }, sql`"status" IN ('qoralama', 'qaytarildi')`)
      await jurnal(id, kim(y), 'Yetakchi ko‘rigiga tayyorladi')
      const n = (await materialTop(id))!
      after(() => tashkilotga(n, `Material tayyor: “${n.title || 'Sarlavhasiz'}”.\nMuallif: ${y.name}. Ko‘rib chiqib, tasdiqlash uchun yuboring.`))
      return { ok: true, message: 'Yetakchiga xabar berildi. U ko‘rib chiqib, matbuot xizmatiga yuboradi.' }
    }
    const e = await yubor((await materialTop(id))!, kim(y))
    return e ? xato(e) : { ok: true, message: 'Material matbuot xizmatiga yuborildi. Natijasi shu yerda va Telegramda ko‘rinadi.' }
  })
}

export async function materialQaytarOl(id: number): Promise<R> {
  return amal(async (y) => {
    const m = await meniki(y, id)
    if (!m || !amaldagi(y) || !(await holatOt(id, ['navbatda'], 'qoralama'))) return xato('Material ko‘rib chiqilmoqda, endi qaytarib bo‘lmaydi.')
    await jurnal(id, kim(y), 'Qaytarib oldi')
    return { ok: true, message: 'Material qoralamaga qaytdi.' }
  })
}

export async function materialOchir(id: number): Promise<R> {
  return amal(async (y) => {
    const m = await meniki(y, id)
    if (!m || m.status !== 'qoralama' || m.firstSentAt) return xato('Faqat hali yuborilmagan qoralamani o‘chirish mumkin.')
    if (!amaldagi(y) && (typeof m.createdBy === 'object' ? m.createdBy?.id : m.createdBy) !== y.id) return xato('Bu qoralamani uni ochgan muallif yoki yetakchi o‘chiradi.')
    await (await db()).delete({ collection: 'org-materials', id, overrideAccess: true })
    return { ok: true, message: 'Qoralama o‘chirildi.' }
  })
}

/** E’lon qilingan materialdagi xato haqida xabar: matbuot xizmati tuzatadi */
export async function tuzatishSora(id: number, matn: string): Promise<R> {
  return amal(async (y) => {
    const m = await meniki(y, id)
    const s = satr(matn, 500).trim()
    if (!m || m.status !== 'elon') return xato('Material saytda emas.')
    if (s.length < 10) return xato('Nimani tuzatish kerakligini yozing.')
    await jurnal(id, kim(y), 'Tuzatish so‘radi', s)
    return { ok: true, message: 'So‘rovingiz matbuot xizmatiga yuborildi.' }
  })
}

export async function rasmYukla(fd: FormData): Promise<R> {
  return amal(async (y) => {
    const f = fd.get('rasm')
    if (!(f instanceof File) || !f.size) return xato('Rasmni tanlang.')
    if (f.size > 10 * 1024 * 1024) return xato(`${f.name.slice(0, 40)}: hajmi 10 MB dan oshmasin.`)
    if (suratNavbatiTola()) return xato('Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.')
    const data = await navbatda(() => rasmTayyorla(f), 'surat')
    if (!data) return xato(`${f.name.slice(0, 40)}: JPG, PNG yoki WEBP, tomonlari kamida 400 piksel bo‘lsin.`)
    const r = await (await db()).create({ collection: 'org-photos', data: { place: y.place }, file: { data, mimetype: 'image/webp', name: `${yangiKod().toLowerCase()}.webp`, size: data.length }, overrideAccess: true })
    return { ok: true, message: '', id: r.id }
  }, false)
}

/** Yetakchi koordinatorga material tayyorlash huquqini beradi yoki oladi: ko‘pi bilan 3 nafar */
export async function muallifQil(id: number, ha: boolean): Promise<R> {
  if (typeof ha !== 'boolean') return xato('Noto‘g‘ri so‘rov.')
  const y = await sessiyaYetakchisi()
  if (!y) return xato('Kabinetga qayta kiring.')
  return amal(async () => {
    const o = await koordinatorTop(y, id)
    if (!o) return xato('Koordinator topilmadi.')
    const payload = await db()
    if (ha && !o.tgChat) return xato('Koordinatorning Telegrami ulanmagan: kabinetga Telegram orqali kiriladi.')
    if (ha && (await payload.count({ collection: 'officers', where: { and: [{ place: { equals: y.place } }, { muallif: { equals: true } }, { status: { equals: 'qabul' } }, { certRevokedAt: { exists: false } }] }, overrideAccess: true })).totalDocs >= 3) return xato('Mualliflar 3 nafardan oshmaydi. Avval birining huquqini oling.')
    if (!(await qulfdaYangila('officers', id, { muallif: ha }, sql`"status" = 'qabul' AND "cert_revoked_at" IS NULL`))) return xato('Koordinator guvohnomasi shu orada o‘zgardi. Sahifani yangilang.')
    const chat = typeof o.tgChat === 'number' ? o.tgChat : null
    if (chat) after(() => xabarBer(chat, ha ? `Yoshlar yetakchingiz ${y.name} Sizga materiallar tayyorlash huquqini berdi. Kabinetni ochish uchun /yetakchim buyrug‘ini yuboring.` : 'Materiallar tayyorlash huquqingiz bekor qilindi.'))
    return { ok: true, message: ha ? 'Muallif qilindi.' : 'Muallif huquqi olindi.' }
  })
}

/** Yakunlangan davr natijasiga e’tiroz: faqat yetakchi, bir marta, 5 ish kuni ichida */
export async function reytingEtirozi(kalit: string, matnIn: string): Promise<R> {
  const y = await sessiyaYetakchisi()
  if (!y) return xato('Kabinetga qayta kiring.')
  return amal(async () => {
    const d = davrKaliti(satr(kalit, 20))
    const text = toJoriyAlifbo(satr(matnIn, 1000)).trim()
    if (!d) return xato('Davr noto‘g‘ri.')
    if (text.length < 20) return xato('Qaysi material yoki ko‘rsatkich bo‘yicha rozi emasligingizni batafsilroq yozing.')
    const { yakun } = await reyting(d)
    if (!yakun) return xato('Bu davr hali yakunlanmagan. E’tiroz yakuniy natijaga bildiriladi.')
    if (etirozOxiri(yakun).getTime() < Date.now()) return xato('E’tiroz bildirish muddati tugagan.')
    const key = `${d.kalit}:${y.place}`
    const payload = await db()
    if ((await payload.count({ collection: 'org-appeals', where: { key: { equals: key } }, overrideAccess: true })).totalDocs) return xato('Bu davr bo‘yicha e’tiroz allaqachon yuborilgan.')
    // javob muddati: 3 ish kuni
    await payload.create({ collection: 'org-appeals', data: { key, period: d.kalit, place: y.place, text, by: y.name, status: 'yangi', dueAt: ishMuddati(new Date(), 27).toISOString() }, overrideAccess: true })
    return { ok: true, message: 'E’tirozingiz yuborildi.' }
  })
}
