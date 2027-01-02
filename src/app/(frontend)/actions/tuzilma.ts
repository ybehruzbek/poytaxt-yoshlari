'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import sharp from 'sharp'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { yangiKod, yangiToken } from '@/lib/guvohnoma/raqam'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { telefonNorm } from '@/lib/telefon'
import { guvohnomaOchir, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db } from '@/lib/tgchat/yozish'
import { azoOl, azoQabul, azoYop, egasiAmalda, idsi, keyingiBosqich, nomKaliti, shaxsOl, tuzilmaOl } from '@/lib/tuzilma/baza'
import { ISHLAR_MAX, QAMROV, toliqNomi, TUZILMA_TURI, YONALISH } from '@/lib/tuzilma/tur'
import type { StudentOrg, TgChat } from '@/payload-types'

export type TR = { ok: boolean; message: string; errors?: Record<string, string>; id?: number }
const xato = (message: string): TR => ({ ok: false, message })
const qisqa = (v: unknown, max: number) => (typeof v === 'string' ? toJoriyAlifbo(v.replace(/[ \t]+/g, ' ').trim()).slice(0, max) : '')
const BELGILANGAN = 'Iltimos, belgilangan maydonlarni tekshiring.'
/** Bitta odam rahbarlik qiladigan tuzilmalar va ko‘rib chiqilayotgan arizalar chegarasi */
const RAHBARLIK_MAX = 3

async function amal(f: (c: TgChat) => Promise<TR>): Promise<TR> {
  try {
    const c = await kabinetChat()
    if (!c) return xato('Kabinetga qayta kiring.')
    if (rateLimited(`tz${c.id}`, 'yutuq')) return xato('Amallar soni ko‘p. Birozdan keyin qayta urinib ko‘ring.')
    const r = await f(c)
    if (r.ok) revalidatePath('/[locale]/kabinet/[[...bolim]]', 'page')
    return r
  } catch (e) {
    logError('tuzilma', e)
    return xato('Amalni bajarib bo‘lmadi. Birozdan keyin qayta urinib ko‘ring.')
  }
}
const rahbarniki = async (c: TgChat, id: number): Promise<StudentOrg | null> => {
  const o = await tuzilmaOl(id)
  // guvohnomasi bekor bo‘lgan odam rahbarlik amallarini bajara olmaydi
  return o && idsi(o.head) === c.id && (await egasiAmalda(c.id)) ? o : null
}

/** Logotip: har qanday rasm 600 px ichiga joylangan PNG’ga aylanadi, fayl ichidagi ortiqcha ma’lumot qolmaydi */
async function logoYoz(fd: FormData): Promise<number | null | { xato: string }> {
  const f = fd.get('logo')
  if (!(f instanceof File) || !f.size) return null
  if (f.size > 5 * 1024 * 1024) return { xato: 'Logotip hajmi 5 MB dan oshmasin.' }
  if (suratNavbatiTola()) return { xato: 'Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.' }
  const b = Buffer.from(await f.arrayBuffer())
  const data = await navbatda(async () => {
    const m = await sharp(b, { limitInputPixels: 50_000_000 }).metadata()
    if (!['png', 'jpeg', 'webp'].includes(m.format ?? '') || Math.min(m.width ?? 0, m.height ?? 0) < 100) return null
    return sharp(b, { limitInputPixels: 50_000_000 }).rotate().resize(600, 600, { fit: 'inside', withoutEnlargement: true }).png({ compressionLevel: 9 }).toBuffer()
  }, 'surat').catch(() => null)
  if (!data) return { xato: 'Logotip ochilmadi. PNG yoki JPG rasm yuklang, tomoni kamida 100 piksel bo‘lsin.' }
  return (await (await db()).create({ collection: 'org-logos', data: {}, file: { data, mimetype: 'image/png', name: `${yangiKod().toLowerCase()}.png`, size: data.length }, overrideAccess: true })).id
}
const logoOchir = async (id: number | null) => void (id && (await (await db()).delete({ collection: 'org-logos', id, overrideAccess: true }).catch((e) => logError('tuzilma-logo', e))))

/** Faoliyat haqidagi maydonlar: arizada ham, ro‘yxatdan o‘tgandan keyin ham rahbar o‘zi yozadi */
function faoliyat(fd: FormData, e: Record<string, string>) {
  const goal = qisqa(fd.get('goal'), 800)
  if (goal.length < 40) e.goal = 'Maqsadini 2–4 gapda yozing (kamida 40 belgi).'
  const works = Array.from({ length: ISHLAR_MAX }, (_, i) => qisqa(fd.get(`work${i}`), 200)).filter(Boolean)
  if (!works.length) e.work0 = 'Kamida bitta ishni yozing.'
  const tarmoq = (k: 'telegram' | 'instagram', dom: string) => {
    const v = typeof fd.get(k) === 'string' ? (fd.get(k) as string).trim().replace(new RegExp(`^(https?://)?(www\\.)?(${dom})/`, 'i'), '').replace(/^@/, '').replace(/[/?].*$/, '') : ''
    if (v && !/^[\w.]{3,40}$/.test(v)) e[k] = 'Sahifa nomini yozing, masalan: @ochiqfikr'
    return v || null
  }
  return { goal, works: works.join('\n'), meeting: qisqa(fd.get('meeting'), 160) || null, open: fd.get('open') !== 'yoq', telegram: tarmoq('telegram', 't\\.me|telegram\\.me'), instagram: tarmoq('instagram', 'instagram\\.com'), headPublic: fd.get('headPublic') === 'on' }
}

/** Yangi ariza yoki tuzatishga qaytarilgan arizani qayta yuborish */
export async function tuzilmaAriza(fd: FormData): Promise<TR> {
  return amal(async (c) => {
    const eski = Number(fd.get('id')) || 0
    const e: Record<string, string> = {}
    const s = await shaxsOl(c.id)
    if (!s) return xato('Ariza berish uchun amaldagi Ittifoq guvohnomasi kerak. Avval a’zo bo‘ling.')
    const buYil = Number(bugunSana().slice(0, 4))
    const name = qisqa(fd.get('name'), 120)
    if (name.length < 3 || !/\p{L}/u.test(name)) e.name = 'Tuzilma nomini to‘liq yozing.'
    const kind = TUZILMA_TURI.find((x) => x.v === fd.get('kind'))?.v
    if (!kind) e.kind = 'Turini tanlang.'
    const direction = YONALISH.find((x) => x.v === fd.get('direction'))?.v
    if (!direction) e.direction = 'Yo‘nalishini tanlang.'
    const scope = QAMROV.find((x) => x.v === fd.get('scope'))?.v
    if (!scope) e.scope = 'Qayerda faoliyat yuritishini tanlang.'
    const place = typeof fd.get('place') === 'string' ? String(fd.get('place')) : ''
    if (scope === 'ott' && !(await kengashOttlari()).includes(place)) e.place = 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.'
    const f = faoliyat(fd, e)
    const founded = Number(fd.get('founded'))
    if (!Number.isInteger(founded) || founded < 1990 || founded > buYil) e.founded = 'Tashkil topgan yilini tanlang.'
    const size = Number(fd.get('size'))
    if (!Number.isInteger(size) || size < 3 || size > 20000) e.size = 'Faol a’zolar sonini yozing (kamida 3 nafar).'
    const headRole = qisqa(fd.get('headRole'), 80)
    if (headRole.length < 3) e.headRole = 'Tuzilmadagi vazifangizni yozing.'
    const headSince = Number(fd.get('headSince'))
    if (!Number.isInteger(headSince) || headSince < 1990 || headSince > buYil) e.headSince = 'Yilni tanlang.'
    else if (founded && headSince < founded) e.headSince = 'Bu yil tuzilma tashkil topgan yildan oldin bo‘lolmaydi.'
    const deputy = qisqa(fd.get('deputy'), 120) || null
    const dt = typeof fd.get('deputyPhone') === 'string' ? String(fd.get('deputyPhone')).trim() : ''
    const deputyPhone = dt ? telefonNorm(dt) : null
    if (dt && !deputyPhone) e.deputyPhone = 'Telefon raqamini to‘g‘ri kiriting.'
    if (fd.get('togri') !== 'on') e.togri = 'Ma’lumotlar to‘g‘riligini tasdiqlang.'
    if (fd.get('consent') !== 'on') e.consent = 'Ma’lumotlardan foydalanishga rozilik bildiring.'
    if (Object.keys(e).length || !kind || !direction || !scope) return { ok: false, errors: e, message: BELGILANGAN }

    const logo = await logoYoz(fd)
    if (logo && typeof logo === 'object') return { ok: false, errors: { logo: logo.xato }, message: BELGILANGAN }
    const p = await db()
    const bosqich = await keyingiBosqich({ scope, place })
    const data = { ...f, name, kalit: nomKaliti(name), kind, direction, scope, place: scope === 'ott' ? place : null, founded, size, help: qisqa(fd.get('help'), 500) || null, headName: s.name || `${s.lastName} ${s.firstName}`, headRole, headSince, deputy, deputyPhone, status: bosqich.status, ...(logo ? { logo } : {}) }
    const r = await birmaBir(async (): Promise<TR> => {
      if (eski) {
        const o = await rahbarniki(c, eski)
        if (!o || o.status !== 'tuzatish') return xato('Bu arizani hozir o‘zgartirib bo‘lmaydi.')
        await p.update({ collection: 'student-orgs', id: eski, data: { ...data, leaderNote: null, leaderAt: null, leaderName: null }, overrideAccess: true })
        if (logo) await logoOchir(idsi(o.logo))
        return { ok: true, message: 'Ariza qayta yuborildi.', id: eski }
      }
      const bor = await p.find({ collection: 'student-orgs', where: { and: [{ head: { equals: c.id } }, { status: { in: ['yetakchida', 'kengashda', 'tuzatish', 'qabul'] } }] }, limit: 10, depth: 0, pagination: false, overrideAccess: true })
      if (bor.docs.length >= RAHBARLIK_MAX) return xato(`Bir kishi ${RAHBARLIK_MAX} tagacha tuzilmaga rahbarlik qilishi mumkin.`)
      if (bor.docs.some((x) => x.kalit === data.kalit && x.place === data.place)) return xato('Bu tuzilma bo‘yicha arizangiz allaqachon bor.')
      const y = await p.create({ collection: 'student-orgs', data: { ...data, head: c.id, certToken: yangiToken(), certCode: yangiKod() }, overrideAccess: true })
      return { ok: true, message: 'Ariza qabul qilindi.', id: y.id }
    })
    if (!r.ok) {
      await logoOchir(logo as number | null)
      return r
    }
    const nomi = toliqNomi({ name, kind })
    after(async () => {
      await xabarBer(c.id, `Tuzilmani ro‘yxatdan o‘tkazish arizangiz qabul qilindi: ${nomi}.\n${bosqich.y ? 'Uni avval oliy ta’lim tashkilotingizning yoshlar yetakchisi, keyin Kengash ko‘rib chiqadi.' : 'Uni Kengash ko‘rib chiqadi.'}`)
      const yc = bosqich.y && idsi(bosqich.y.tgChat as number | { id: number } | null)
      if (yc) await xabarBer(yc, `Talabalar tuzilmasini ro‘yxatdan o‘tkazish arizasi keldi: ${nomi}.\nRahbari: ${s.name}.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi/tuzilmalar`)
    })
    return r
  })
}

/** Ro‘yxatdan o‘tgan tuzilmaning sahifasidagi ma’lumot. Nomi, turi, yo‘nalishi va tashkiloti guvohnomada yozilgan: ularni Kengash o‘zgartiradi */
export async function tuzilmaSaqla(fd: FormData): Promise<TR> {
  return amal(async (c) => {
    const o = await rahbarniki(c, Number(fd.get('id')))
    if (!o || o.status !== 'qabul') return xato('Tuzilma topilmadi.')
    const e: Record<string, string> = {}
    const f = faoliyat(fd, e)
    if (Object.keys(e).length) return { ok: false, errors: e, message: BELGILANGAN }
    const logo = await logoYoz(fd)
    if (logo && typeof logo === 'object') return { ok: false, errors: { logo: logo.xato }, message: BELGILANGAN }
    await (await db()).update({ collection: 'student-orgs', id: o.id, data: { ...f, ...(logo ? { logo } : {}) }, overrideAccess: true })
    if (logo) await logoOchir(idsi(o.logo))
    revalidatePath('/[locale]/faoliyat/talabalar-tuzilmalari', 'layout')
    return { ok: true, message: 'Saqlandi. Tuzilmangiz sahifasi yangilandi.' }
  })
}

/** Tuzilmaga a’zo bo‘lish arizasi: ma’lumot amaldagi guvohnomadan olinadi */
export async function azolikSora(id: number): Promise<TR> {
  return amal(async (c) => {
    const o = await tuzilmaOl(id)
    if (!o || o.status !== 'qabul') return xato('Tuzilma topilmadi.')
    if (!o.open) return xato('Tuzilma hozircha yangi a’zo qabul qilmayapti.')
    const s = await shaxsOl(c.id)
    if (!s) return xato('Ariza berish uchun amaldagi Ittifoq guvohnomasi kerak. Avval a’zo bo‘ling.')
    const p = await db()
    const key = `${o.id}:${c.id}`
    const r = await birmaBir(async (): Promise<TR> => {
      const bor = (await p.find({ collection: 'student-org-members', where: { key: { equals: key } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
      if (bor?.status === 'qabul') return xato('Siz bu tuzilma a’zosisiz.')
      if (bor?.status === 'yangi') return xato('Arizangiz allaqachon yuborilgan, rahbar javobini kuting.')
      const data = { status: 'yangi' as const, role: 'azo' as const, reason: null, lastName: s.lastName, firstName: s.firstName, patronymic: s.patronymic || null, place: s.place || null }
      await (bor ? p.update({ collection: 'student-org-members', id: bor.id, data, overrideAccess: true }) : p.create({ collection: 'student-org-members', data: { ...data, org: o.id, chat: c.id, key }, overrideAccess: true }))
      return { ok: true, message: 'Arizangiz tuzilma rahbariga yuborildi.' }
    })
    const bosh = idsi(o.head)
    if (r.ok && bosh) after(() => xabarBer(bosh, `Tuzilmangizga a’zolik arizasi keldi: ${s.name}.\n\nKo‘rib chiqish: ${SITE}/uz/kabinet/tuzilmam/t${o.id}`))
    return r
  })
}

/** Rahbarning a’zolik arizasiga javobi */
export async function azolikJavob(id: number, ha: boolean, sababIn = ''): Promise<TR> {
  return amal(async (c) => {
    const m = await azoOl(id)
    const o = m && (await rahbarniki(c, idsi(m.org)!))
    if (!m || !o || o.status !== 'qabul') return xato('Ariza topilmadi.')
    if (ha === true) {
      const r = await azoQabul(o, id)
      if (r.keyin) after(r.keyin)
      return { ok: r.ok, message: r.message }
    }
    const sabab = qisqa(sababIn, 300)
    if (sabab.length < 5) return xato('Rad etish sababini yozing: u arizachiga yuboriladi.')
    if (!(await azoYop(m, 'rad', sabab))) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const chat = idsi(m.chat)
    if (chat) after(() => xabarBer(chat, `Tuzilmaga a’zolik arizangiz qabul qilinmadi: ${toliqNomi(o)}.\nSababi: ${sabab.replace(/\.$/, '')}.`))
    return { ok: true, message: 'Ariza rad etildi, sababi arizachiga yuborildi.' }
  })
}

/** A’zolikni tugatish: rahbar sababini yozib chiqaradi yoki a’zoning o‘zi chiqadi */
export async function azolikTugat(id: number, sababIn = ''): Promise<TR> {
  return amal(async (c) => {
    const m = await azoOl(id)
    const o = m && (await tuzilmaOl(idsi(m.org)!))
    const ozi = !!m && idsi(m.chat) === c.id
    if (!m || !o || (!ozi && !(await rahbarniki(c, o.id)))) return xato('A’zo topilmadi.')
    if (m.role === 'rahbar') return xato('Rahbar o‘rniga avval yangi rahbar tayinlanadi: buning uchun Kengashga yozing.')
    const sabab = ozi ? 'A’zoning o‘zi chiqdi' : qisqa(sababIn, 300)
    if (sabab.length < 5) return xato('Sababini yozing: u a’zoga yuboriladi.')
    if (!(await azoYop(m, 'chiqdi', sabab))) return xato('A’zolik allaqachon tugatilgan.')
    const chat = idsi(m.chat)
    after(async () => {
      if (chat && m.certNo) await guvohnomaOchir(chat, m.certNo)
      if (chat && !ozi) await xabarBer(chat, `Tuzilmadagi a’zoligingiz tugatildi: ${toliqNomi(o)}.\nSababi: ${sabab.replace(/\.$/, '')}.`)
    })
    return { ok: true, message: ozi ? 'Tuzilmadan chiqdingiz.' : 'A’zolik tugatildi, guvohnomasi bekor bo‘ldi.' }
  })
}
