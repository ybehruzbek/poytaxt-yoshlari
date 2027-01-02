'use server'

import { revalidatePath } from 'next/cache'
import { after } from 'next/server'
import sharp from 'sharp'

import { toJoriyAlifbo } from '@/lib/alifbo'
import { bugunSana, sanaTogri } from '@/lib/guvohnoma/muddat'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { amaldagiYetakchi, kengashOttlari } from '@/lib/guvohnoma/rahbar'
import { yangiKod, yangiToken } from '@/lib/guvohnoma/raqam'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { kabinetChat } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { rasmTayyorla } from '@/lib/material/oqim'
import { kunlikTolgan, rateLimited } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { tugJoyOqi } from '@/lib/tug-joy'
import { telefonNorm } from '@/lib/telefon'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db } from '@/lib/tgchat/yozish'
import { bekorQilingan, idsi, keyingiBosqich, nomKaliti, shaxsOl, taklifJavobi, tuzilmaOl, yetakchisizMatni } from '@/lib/tuzilma/baza'
import { type Azo, type Ish, ISHLAR_MAX, QAMROV, RASMIY, TARKIB_MAX, toliqNomi, TUZILMA_TURI, UCHRASHISH, YONALISH, YORDAM } from '@/lib/tuzilma/tur'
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
  return o && idsi(o.head) === c.id && !(await bekorQilingan(c.id)) ? o : null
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
  if (goal.length < 30) e.goal = 'Nima ish qilishingizni 2–4 gapda yozing.'
  const bugun = bugunSana()
  const works: Ish[] = []
  for (let n = 0; n < ISHLAR_MAX; n++) {
    const v = { t: qisqa(fd.get(`work${n}`), 200), oy: String(fd.get(`oy${n}`) ?? ''), soni: Number(fd.get(`soni${n}`)) || 0, link: typeof fd.get(`link${n}`) === 'string' ? String(fd.get(`link${n}`)).trim().slice(0, 300) : '' }
    if (!v.t && !v.oy && !v.soni && !v.link) {
      if (!n) Object.assign(e, { work0: 'Oxirgi tadbiringizni yozing.', oy0: 'Qachon bo‘lganini tanlang.', soni0: 'Qatnashganlar sonini yozing.' })
      continue
    }
    if (v.t.length < 5) e[`work${n}`] = 'Nima ish qilinganini yozing.'
    if (!/^(19|20)\d\d-(0[1-9]|1[0-2])$/.test(v.oy) || v.oy > bugun.slice(0, 7)) e[`oy${n}`] = 'Qachon bo‘lganini tanlang.'
    if (!Number.isInteger(v.soni) || v.soni < 1 || v.soni > 100_000) e[`soni${n}`] = 'Qatnashganlar sonini yozing.'
    if (v.link && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v.link)) e[`link${n}`] = 'Havolani to‘liq yozing, masalan: t.me/kanal/123'
    works.push({ ...v, link: v.link && !/^https?:/i.test(v.link) ? `https://${v.link}` : v.link })
  }
  const often = UCHRASHISH.find((x) => x === fd.get('often'))
  if (!often) e.often = 'Qanchalik tez-tez yig‘ilishingizni tanlang.'
  const size = Number(fd.get('size'))
  if (!Number.isInteger(size) || size < 1 || size > 20000) e.size = 'Hozir faol a’zolar sonini yozing.'
  const son = (k: string) => (String(fd.get(k) ?? '').trim() ? Number(fd.get(k)) : null)
  const [total, girls] = [son('total'), son('girls')]
  if (total === null || !Number.isInteger(total) || total < 1 || total > 20000) e.total = 'Jami a’zolar sonini yozing.'
  else if (Number.isInteger(size) && size > total) e.size = 'Faol a’zolar jami a’zolardan ko‘p bo‘lolmaydi.'
  if (girls !== null && (!Number.isInteger(girls) || girls < 0 || (total !== null && girls > total))) e.girls = 'Jami a’zolardan ko‘p bo‘lmagan son yozing.'
  const official = RASMIY.find((x) => x.v === fd.get('official'))?.v
  if (!official) e.official = 'Birini tanlang.'
  const headStudy = qisqa(fd.get('headStudy'), 160)
  if (headStudy.length < 4) e.headStudy = 'O‘qish yoki ish joyingizni yozing.'
  const headSince = Number(fd.get('headSince'))
  if (!Number.isInteger(headSince) || headSince < 1990 || headSince > Number(bugun.slice(0, 4))) e.headSince = 'Yilni tanlang.'
  // rahbardan tashqari kamida bir kishi: tuzilmani bitta odam yuritmaydi, rahbar topilmasa Kengash unga murojaat qiladi
  const team: Azo[] = []
  for (let n = 0; n < TARKIB_MAX; n++) {
    const v = { n: qisqa(fd.get(`an${n}`), 120), v: qisqa(fd.get(`av${n}`), 80), t: typeof fd.get(`at${n}`) === 'string' ? String(fd.get(`at${n}`)).trim() : '', och: fd.get(`ao${n}`) === 'on' }
    if (!v.n && !v.v && !v.t && n) continue
    if (v.n.split(' ').length < 2) e[`an${n}`] = 'Familiyasi va ismini yozing.'
    if (v.v.length < 3) e[`av${n}`] = 'Vazifasini yozing.'
    const t = v.t ? telefonNorm(v.t) : ''
    if (t === null || (!n && !v.t)) e[`at${n}`] = 'Telefon raqamini to‘g‘ri kiriting.'
    team.push({ ...v, t: t || '' })
  }
  const founder = qisqa(fd.get('founder'), 160) || null
  const history = qisqa(fd.get('history'), 1500) || null
  const headAbout = qisqa(fd.get('headAbout'), 600) || null
  const tarmoq = (k: 'telegram' | 'instagram', dom: string) => {
    const v = typeof fd.get(k) === 'string' ? (fd.get(k) as string).trim().replace(new RegExp(`^(https?://)?(www\\.)?(${dom})/`, 'i'), '').replace(/^@/, '').replace(/[/?].*$/, '') : ''
    if (v && !/^[\w.]{3,40}$/.test(v)) e[k] = 'Sahifa nomini yozing, masalan: @ochiqfikr'
    return v || null
  }
  return { team, total, girls, official, headStudy, headSince, plan: qisqa(fd.get('plan'), 500) || null, problem: qisqa(fd.get('problem'), 600) || null, direction2: YONALISH.find((x) => x.v === fd.get('direction2') && x.v !== 'boshqa')?.v ?? null, needs: YORDAM.filter((x) => fd.getAll('needs').includes(x)), meet: qisqa(fd.get('meet'), 120) || null, meetPlace: qisqa(fd.get('meetPlace'), 160) || null, join: qisqa(fd.get('join'), 500) || null, gives: qisqa(fd.get('gives'), 600) || null, goal, founder, history, headAbout, works, often, size, results: qisqa(fd.get('results'), 800) || null, telegram: tarmoq('telegram', 't\\.me|telegram\\.me'), instagram: tarmoq('instagram', 'instagram\\.com'), headPublic: fd.get('headPublic') === 'on' }
}

/** Yangi ariza yoki tuzatishga qaytarilgan arizani qayta yuborish */
export async function tuzilmaAriza(fd: FormData): Promise<TR> {
  return amal(async (c) => {
    const eski = Number(fd.get('id')) || 0
    const e: Record<string, string> = {}
    const s = await shaxsOl(c.id)
    if (!s && (await bekorQilingan(c.id))) return xato('Guvohnomangiz bekor qilingan. Ariza berish uchun avval Kengashga yozing.')
    // Ittifoq a’zosi bo‘lmagan rahbar ismi va telefonini o‘zi yozadi, a’zoniki guvohnomasidan olinadi
    const headName = s?.name ?? qisqa(fd.get('headName'), 120)
    const headPhone = s ? null : telefonNorm(typeof fd.get('headPhone') === 'string' ? String(fd.get('headPhone')) : '')
    if (!s && (headName.split(' ').length < 2 || !/^[\p{L}‘’ -]+$/u.test(headName))) e.headName = 'Familiyangiz, ismingiz va otangizning ismini yozing.'
    const headBirthDate = s ? null : String(fd.get('birthDate') ?? '')
    const tugJoy = s ? null : tugJoyOqi(String(fd.get('birthRegion') ?? ''), qisqa(fd.get('birthDistrict'), 60))
    if (headBirthDate !== null && (!sanaTogri(headBirthDate) || headBirthDate > bugunSana())) e.birthDate = 'Tug‘ilgan sanangizni to‘liq kiriting.'
    if (tugJoy && 'xato' in tugJoy) e.birthRegion = tugJoy.xato
    if (!s && !headPhone) e.headPhone = 'Telefon raqamini to‘g‘ri kiriting.'
    const buYil = Number(bugunSana().slice(0, 4))
    const name = qisqa(fd.get('name'), 120)
    if (name.length < 3 || !/\p{L}/u.test(name)) e.name = 'Tuzilma nomini to‘liq yozing.'
    const kind = TUZILMA_TURI.find((x) => x.v === fd.get('kind'))?.v
    if (!kind) e.kind = 'Turini tanlang.'
    const direction = YONALISH.find((x) => x.v === fd.get('direction'))?.v
    if (!direction) e.direction = 'Yo‘nalishini tanlang.'
    // bitta ro‘yxat: oliy ta’lim tashkiloti yoki kengroq qamrov
    const place = typeof fd.get('place') === 'string' ? String(fd.get('place')) : ''
    const scope = QAMROV.find((x) => x.v !== 'ott' && x.v === place)?.v ?? 'ott'
    if (scope === 'ott' && !(await kengashOttlari()).includes(place)) e.place = 'Oliy ta’lim tashkilotini ro‘yxatdan tanlang.'
    const f = faoliyat(fd, e)
    const founded = Number(fd.get('founded'))
    if (!Number.isInteger(founded) || founded < 1990 || founded > buYil) e.founded = 'Tashkil topgan yilini tanlang.'
    else if (f.headSince && f.headSince < founded) e.headSince = 'Bu yil tuzilma ochilgan yildan oldin bo‘lolmaydi.'
    const headRole = qisqa(fd.get('headRole'), 80)
    if (headRole.length < 3) e.headRole = 'Tuzilmada kimligingizni yozing.'
    if (fd.get('togri') !== 'on') e.togri = 'Ma’lumotlar to‘g‘riligini va rozilikni tasdiqlang.'
    if (Object.keys(e).length || !kind || !direction) return { ok: false, errors: e, message: BELGILANGAN }

    const logo = await logoYoz(fd)
    if (logo && typeof logo === 'object') return { ok: false, errors: { logo: logo.xato }, message: BELGILANGAN }
    const p = await db()
    const bosqich = await keyingiBosqich({ scope, place })
    const data = { ...f, direction2: f.direction2 === direction ? null : f.direction2, name, kalit: nomKaliti(name), kind, direction, scope, place: scope === 'ott' ? place : null, founded, headName, headPhone, ...(tugJoy && !('xato' in tugJoy) ? { headBirthDate, headBirthRegion: tugJoy.birthRegion, headBirthDistrict: tugJoy.birthDistrict } : {}), headRole, status: bosqich.status, ...(logo ? { logo } : {}) }
    const r = await birmaBir(async (): Promise<TR> => {
      if (eski) {
        const o = await rahbarniki(c, eski)
        if (!o || o.status !== 'tuzatish') return xato('Bu arizani hozir o‘zgartirib bo‘lmaydi.')
        // tasdiq aynan shu arizaga beriladi: qayta yuborilsa, avvalgisi kuchini yo‘qotadi (leaderAt bo‘shaydi, tasdiqTosigi)
        // yetakchining avvalgi xulosasi o‘chmaydi: qamrovni o‘zgartirib qayta yuborilsa ham Kengash uni ko‘radi va u bahoga kiradi
        await p.update({ collection: 'student-orgs', id: eski, data: { ...data, reason: null, leaderAt: null }, overrideAccess: true })
        if (logo) await logoOchir(idsi(o.logo))
        return { ok: true, message: 'Ariza qayta yuborildi.', id: eski }
      }
      const bor = await p.find({ collection: 'student-orgs', where: { and: [{ head: { equals: c.id } }, { status: { in: ['yetakchida', 'kengashda', 'tuzatish', 'qabul'] } }] }, limit: 10, depth: 0, pagination: false, overrideAccess: true })
      if (bor.docs.length >= RAHBARLIK_MAX) return xato(`Bir kishi ${RAHBARLIK_MAX} tagacha tuzilmaga rahbarlik qilishi mumkin.`)
      if (bor.docs.some((x) => x.kalit === data.kalit && x.place === data.place)) return xato('Bu tuzilma bo‘yicha arizangiz allaqachon bor.')
      const y = await p.create({ collection: 'student-orgs', data: { ...data, head: c.id, certToken: yangiToken(), certCode: yangiKod() }, overrideAccess: true })
      const taklif = Number(fd.get('taklif'))
      if (Number.isSafeInteger(taklif) && taklif > 0) await taklifJavobi(taklif, c.chatId, 'ariza', y.id)
      return { ok: true, message: 'Ariza qabul qilindi.', id: y.id }
    })
    if (!r.ok) {
      await logoOchir(logo as number | null)
      return r
    }
    const nomi = toliqNomi({ name, kind })
    after(async () => {
      await xabarBer(c.id, `Tuzilmani ro‘yxatdan o‘tkazish arizangiz qabul qilindi: ${nomi}.\n${bosqich.y ? 'Uni avval oliy ta’lim tashkilotingizning yoshlar yetakchisi, keyin Kengash ko‘rib chiqadi.' : scope === 'ott' && place ? `\n${yetakchisizMatni(place)}` : 'Uni Kengash ko‘rib chiqadi.'}`)
      const yc = bosqich.y && idsi(bosqich.y.tgChat as number | { id: number } | null)
      if (yc) await xabarBer(yc, `Talabalar tuzilmasini ro‘yxatdan o‘tkazish arizasi keldi: ${nomi}.\nRahbari: ${headName}.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi/tuzilmalar`)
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
    if (f.headSince && f.headSince < o.founded) e.headSince = 'Bu yil tuzilma ochilgan yildan oldin bo‘lolmaydi.'
    if (Object.keys(e).length) return { ok: false, errors: e, message: BELGILANGAN }
    const logo = await logoYoz(fd)
    if (logo && typeof logo === 'object') return { ok: false, errors: { logo: logo.xato }, message: BELGILANGAN }
    await (await db()).update({ collection: 'student-orgs', id: o.id, data: { ...f, direction2: f.direction2 === o.direction ? null : f.direction2, ...(logo ? { logo } : {}) }, overrideAccess: true })
    if (logo) await logoOchir(idsi(o.logo))
    // sahifa darhol yangilanadi, lekin izsiz emas: nima o‘zgargani jurnalga yoziladi, yetakchiga kuniga bir marta xabar boradi
    const KUZAT = { goal: 'maqsadi', works: 'ishlari', results: 'natijalari', history: 'tarixi', telegram: 'Telegrami', instagram: 'Instagrami', team: 'tarkibi' } as const
    const y = f as Record<string, unknown>, avvalgi = o as unknown as Record<string, unknown>
    // baza JSON kalitlari tartibini almashtiradi: solishtirishdan oldin tartiblanadi
    const matni = (v: unknown) => JSON.stringify(v || null, (_, z: unknown) => (z && typeof z === 'object' && !Array.isArray(z) ? Object.fromEntries(Object.entries(z).sort(([a], [b]) => a.localeCompare(b))) : z))
    const ozgardi = Object.entries(KUZAT).filter(([k]) => k in y && matni(y[k]) !== matni(avvalgi[k]))
    const nima = [...(logo ? ['logotipi'] : []), ...ozgardi.map(([, v]) => v)]
    if (nima.length)
      after(async () => {
        const izoh = ozgardi.filter(([k]) => k !== 'team').map(([k, v]) => `${v}: ${JSON.stringify(avvalgi[k] ?? '')} → ${JSON.stringify(y[k] ?? '')}`.slice(0, 400)).join('\n').slice(0, 1500)
        await (await db()).create({ collection: 'xodim-jurnali', data: { tur: 'student-orgs', yozuv: o.id, amal: `Rahbari sahifani yangiladi: ${nima.join(', ')}`.slice(0, 200), izoh: izoh || undefined, kim: o.headName }, overrideAccess: true }).catch((err) => logError('tuzilma-jurnal', err))
        const e = o.scope === 'ott' && o.place ? await amaldagiYetakchi(o.place) : null
        const yc = e && idsi(e.tgChat as number | { id: number } | null)
        if (yc && !kunlikTolgan(`tuzilma-sahifa:${o.id}`, 1)) await xabarBer(yc, `“${o.name}” tuzilmasining rahbari sahifasini yangiladi: ${nima.join(', ')}.\n\nKo‘rish: ${SITE}/uz/yetakchi/tuzilmalar`)
      })
    revalidatePath('/[locale]/faoliyat/talabalar-tuzilmalari', 'layout')
    return { ok: true, message: 'Saqlandi. Tuzilmangiz sahifasi yangilandi.' }
  })
}

/* ---------- Yangiliklar ---------- */
const SURAT_MAX = 4
const KUNIGA = 3

/** Rahbar tuzilma sahifasiga yangilik yozadi. Sayt rasmiy, shuning uchun u yetakchi yoki Kengash tasdiqlagach chiqadi */
export async function yangilikYoz(fd: FormData): Promise<TR> {
  return amal(async (c) => {
    const o = await rahbarniki(c, Number(fd.get('id')))
    if (!o || o.status !== 'qabul') return xato('Tuzilma topilmadi.')
    const e: Record<string, string> = {}
    const title = qisqa(fd.get('title'), 140)
    if (title.length < 8) e.title = 'Sarlavhani yozing (kamida 8 belgi).'
    const text = qisqa(fd.get('text'), 3000)
    if (text.length < 40) e.text = 'Nima bo‘lganini yozing (kamida 40 belgi).'
    const day = String(fd.get('day') ?? '')
    if (!sanaTogri(day) || day > bugunSana() || day < '2000-01-01') e.day = 'Sanasini tanlang.'
    const xom = typeof fd.get('link') === 'string' ? String(fd.get('link')).trim().slice(0, 300) : ''
    if (xom && !/^(https?:\/\/)?[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(xom)) e.link = 'Havolani to‘liq yozing, masalan: t.me/kanal/123'
    const f = fd.getAll('surat').filter((x): x is File => x instanceof File && x.size > 0)
    if (!f.length) e.surat = 'Kamida bitta surat yuklang.'
    else if (f.length > SURAT_MAX) e.surat = `Suratlar ${SURAT_MAX} tadan oshmasin.`
    else if (f.some((x) => x.size > 10 * 1024 * 1024)) e.surat = 'Har bir surat 10 MB dan oshmasin.'
    if (Object.keys(e).length) return { ok: false, errors: e, message: BELGILANGAN }
    const p = await db()
    const bugungi = await p.count({ collection: 'student-org-news', where: { and: [{ org: { equals: o.id } }, { createdAt: { greater_than: new Date(Date.now() - 86_400_000).toISOString() } }] }, overrideAccess: true })
    if (bugungi.totalDocs >= KUNIGA) return xato(`Bir kunda ${KUNIGA} tagacha yangilik yuboriladi.`)
    if (kunlikTolgan(`tuzilma-yangilik:${o.id}`, KUNIGA * 2)) return xato('Bugun yangilik yuborish chegarasi to‘ldi. Ertaga qayta urinib ko‘ring.')
    if (suratNavbatiTola()) return xato('Hozir band. Bir daqiqadan keyin qayta urinib ko‘ring.')
    const tayyor: Buffer[] = []
    for (const x of f) {
      const b = await navbatda(() => rasmTayyorla(x), 'surat')
      if (!b) return { ok: false, errors: { surat: 'Surat ochilmadi. JPG, PNG yoki WEBP, tomonlari kamida 400 piksel bo‘lsin.' }, message: BELGILANGAN }
      tayyor.push(b)
    }
    const n = await p.create({ collection: 'student-org-news', data: { org: o.id, status: 'kutmoqda', title, text, day, link: xom ? (/^https?:/i.test(xom) ? xom : `https://${xom}`) : null }, overrideAccess: true })
    try {
      for (const b of tayyor) await p.create({ collection: 'student-org-photos', data: { news: n.id }, file: { data: b, mimetype: 'image/webp', name: `${yangiKod().toLowerCase()}.webp`, size: b.length }, overrideAccess: true })
    } catch (err) {
      await yangilikniYoq(n.id)
      throw err
    }
    after(async () => {
      const y = o.scope === 'ott' && o.place ? await amaldagiYetakchi(o.place) : null
      const yc = y && idsi(y.tgChat as number | { id: number } | null)
      if (yc) await xabarBer(yc, `Tashkilotingizdagi tuzilma yangilik yubordi: ${toliqNomi(o)}.\n${title}\n\nTasdiqlash: ${SITE}/uz/yetakchi/tuzilmalar`)
    })
    return { ok: true, message: 'Yangilik yuborildi. Tasdiqlangach, sahifangizda chiqadi.' }
  })
}
async function yangilikniYoq(id: number) {
  const p = await db()
  for (const x of (await p.find({ collection: 'student-org-photos', where: { news: { equals: id } }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs) await p.delete({ collection: 'student-org-photos', id: x.id, overrideAccess: true })
  await p.delete({ collection: 'student-org-news', id, overrideAccess: true })
}
export async function yangilikOchir(id: number): Promise<TR> {
  return amal(async (c) => {
    const n = Number.isSafeInteger(id) ? await (await db()).findByID({ collection: 'student-org-news', id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    if (!n || !(await rahbarniki(c, idsi(n.org)!))) return xato('Yangilik topilmadi.')
    await yangilikniYoq(id)
    revalidatePath('/[locale]/faoliyat/talabalar-tuzilmalari', 'layout')
    return { ok: true, message: 'Yangilik o‘chirildi.' }
  })
}

/** Taklif qilingan tuzilma haqidagi qisqa javob: endi ishlamaydi yoki yozgan odam rahbar emas. Inventarizatsiyada ko‘rinadi */
export async function taklifRad(id: number, javob: 'ishlamaydi' | 'rahbar_emas'): Promise<TR> {
  if (!Number.isSafeInteger(id) || (javob !== 'ishlamaydi' && javob !== 'rahbar_emas')) return xato('Noto‘g‘ri so‘rov.')
  return amal(async (c) => ((await taklifJavobi(id, c.chatId, javob)) ? { ok: true, message: 'Javobingiz uchun rahmat.' } : xato('Bu savolga allaqachon javob berilgan.')))
}
