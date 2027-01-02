'use server'

import { sql } from '@payloadcms/db-postgres'

import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { kunlikTolgan } from '@/lib/rate-limit'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle } from '@/lib/tgchat/yozish'
import { idsi, type Natija, rahbarQoy, royxatdanChiqar, royxatgaOl, tuzilmaOl, tuzilmaYubor, yangilikQaror, yetakchisizMatni } from '@/lib/tuzilma/baza'
import { ishlar, MATN, type MatnKaliti, toliqNomi } from '@/lib/tuzilma/tur'

import { getUser } from './auth'
import { isId, str } from './guard'
import { after, revalidatePath } from './keyin'
import { parolsiz, ruxsatYoq } from './ruxsat'

type R = { ok: boolean; message: string }
const xato = (message: string): R => ({ ok: false, message })

/** Tuzilmalar bo‘yicha qarorni faqat administrator qabul qiladi */
async function amal(id: number, f: (kim: string) => Promise<Natija>): Promise<R> {
  const user = await getUser()
  if (!user || user.role !== 'admin') return xato(await ruxsatYoq())
  if (!isId(id)) return xato('Noto‘g‘ri so‘rov.')
  try {
    const r = await f(user.name || 'Kengash xodimi')
    if (r.ok) {
      revalidatePath('/boshqaruv', 'layout')
      revalidatePath('/[locale]/faoliyat/talabalar-tuzilmalari', 'layout')
      if (r.keyin) after(r.keyin)
    }
    return { ok: r.ok, message: r.message }
  } catch (e) {
    logError('tuzilma-panel', e)
    return xato('Amalni bajarib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

export const tuzilmaRoyxatga = async (id: number, tekshirdim = false): Promise<R> => amal(id, (kim) => royxatgaOl(id, kim, tekshirdim === true))

export async function tuzilmaQaytar(id: number, holat: 'tuzatish' | 'rad', sababIn: string): Promise<R> {
  const sabab = str(sababIn, 500).trim()
  if (holat !== 'tuzatish' && holat !== 'rad') return xato('Noto‘g‘ri so‘rov.')
  if (sabab.length < 5) return xato('Sababini yozing: u tuzilma rahbariga yuboriladi.')
  return amal(id, async (kim) => {
    const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "status" = ${holat}::"enum_student_orgs_status", "reason" = ${sabab}, "decided_by" = ${kim}, "decided_at" = now(), "updated_at" = now() WHERE "id" = ${id} AND "status" IN ('kengashda', 'yetakchida') RETURNING "head_id" AS chat, "name", "kind"`)
    const o = r.rows[0] as { chat: number | null; name: string; kind: string } | undefined
    if (!o) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const s = sabab.replace(/\.$/, '')
    return {
      ok: true,
      message: holat === 'rad' ? 'Ariza rad etildi, sababi rahbarga yuboriladi.' : 'Ariza tuzatishga qaytarildi, sababi rahbarga yuboriladi.',
      keyin: async () => void (o.chat && (await xabarBer(Number(o.chat), holat === 'rad' ? `Tuzilma arizangiz rad etildi: ${toliqNomi(o)}.\nSababi: ${s}.` : `Tuzilma arizangiz tuzatishga qaytarildi: ${toliqNomi(o)}.\nSababi: ${s}.\n\nTuzatish: ${SITE}/uz/kabinet/tuzilmam/t${id}`))),
    }
  })
}

export async function tuzilmaChiqar(id: number, sababIn: string): Promise<R> {
  const sabab = str(sababIn, 500).trim()
  if (sabab.length < 5) return xato('Sababini yozing: u tuzilma rahbariga yuboriladi.')
  return amal(id, async (kim) => {
    const rad = await parolsiz()
    return rad ? xato(rad) : royxatdanChiqar(id, sabab, kim)
  })
}

export const tuzilmaRahbari = async (id: number, raqam: string, ism = ''): Promise<R> => (str(raqam, 30).trim().length > 5 ? amal(id, async () => {
        const rad = await parolsiz()
        return rad ? xato(rad) : rahbarQoy(id, str(raqam, 30), str(ism, 120))
      }) : xato('Yangi rahbarning guvohnoma yoki telefon raqamini yozing.'))

export async function yangilikPaneldan(id: number, ha: boolean, sababIn: string): Promise<R> {
  const sabab = str(sababIn, 300).trim()
  if (typeof ha !== 'boolean') return xato('Noto‘g‘ri so‘rov.')
  if (!ha && sabab.length < 5) return xato('Sababini yozing: u rahbarga yuboriladi.')
  return amal(id, (kim) => yangilikQaror(id, ha, sabab, kim))
}

/** Logotip o‘rniga odam yoki tadbir surati yuklangan bo‘lsa: rasm olib tashlanadi, rahbarga nima kerakligi yoziladi */
export const tuzilmaLogosiz = async (id: number): Promise<R> =>
  amal(id, async (kim) => {
    const r = await (await drizzle()).execute(sql`WITH e AS (SELECT "id", "logo_id" FROM "student_orgs" WHERE "id" = ${id} AND "logo_id" IS NOT NULL FOR UPDATE)
      UPDATE "student_orgs" o SET "logo_id" = NULL, "updated_at" = now() FROM e WHERE o."id" = e."id" RETURNING e."logo_id" AS logo, o."head_id" AS chat, o."name", o."kind"`)
    const o = r.rows[0] as { logo: number; chat: number | null; name: string; kind: string } | undefined
    if (!o) return xato('Logotip allaqachon olib tashlangan. Sahifani yangilang.')
    const p = await db()
    await p.delete({ collection: 'org-logos', id: Number(o.logo), overrideAccess: true }).catch((e) => logError('tuzilma-logo', e))
    await p.create({ collection: 'xodim-jurnali', data: { tur: 'student-orgs', yozuv: id, amal: 'Logotip olib tashlandi', izoh: 'Logotip o‘rniga boshqa rasm yuklangan', kim }, overrideAccess: true })
    return {
      ok: true,
      message: 'Logotip olib tashlandi, rahbarga tushuntirish yuboriladi.',
      keyin: async () => void (o.chat && (await xabarBer(Number(o.chat), `${toliqNomi(o)}: logotip o‘rniga yuklangan rasm olib tashlandi, chunki u tuzilma belgisi emas.\n\nLogotip — tuzilmaning o‘z belgisi: nomi yoki ramzi chizilgan, foni oq yoki shaffof rasm (PNG yoki JPG). Odam surati, tadbir surati va e’lon to‘g‘ri kelmaydi.\n\nLogotipingiz bo‘lsa, shu yerda yuklang: ${SITE}/uz/kabinet/tuzilmam/t${id}\nBo‘lmasa, hech narsa qilish shart emas: o‘rniga yo‘nalishingiz belgisi chiqadi.`))),
    }
  })

/**
 * Saytdagi matnni tahrirlash. Faqat MATN dagi maydonlar va tadbir nomlari o‘zgaradi; raqamlar, sanalar va havolalar rahbarniki bo‘lib qoladi.
 * `v` — xodim ko‘rgan holat: shu orada rahbar o‘zi o‘zgartirgan bo‘lsa, uning yozgani ustiga yozilmaydi.
 */
export async function tuzilmaMatni(id: number, v: string, matn: Partial<Record<MatnKaliti, string>>, ishNomi: string[], xabar: boolean): Promise<R> {
  if (!matn || typeof matn !== 'object' || !Array.isArray(ishNomi)) return xato('Noto‘g‘ri so‘rov.')
  return amal(id, async (kim) => {
    const o = await tuzilmaOl(id)
    if (!o) return xato('Tuzilma topilmadi.')
    if (o.updatedAt !== v) return xato('Ma’lumot shu orada o‘zgargan. Sahifani yangilab, qayta tahrirlang.')
    const data: Record<string, unknown> = {}
    const nima: string[] = []
    for (const m of MATN) {
      if (typeof matn[m.k] !== 'string') continue
      const y = matn[m.k]!.replace(/\r/g, '').trim().slice(0, m.max)
      if (y === (o[m.k] ?? '').trim()) continue
      if (!y && (m.k === 'goal' || m.k === 'headRole')) return xato(`“${m.t}” bo‘sh qolmasin.`)
      data[m.k] = y || null
      nima.push(m.t.replace(/ \(.*/, ''))
    }
    const ish = ishlar(o.works)
    const works = ish.map((x, i) => ({ ...x, t: str(ishNomi[i] ?? x.t, 200).trim() || x.t }))
    if (works.some((x, i) => x.t !== ish[i].t)) {
      data.works = works
      nima.push('Tadbir nomlari')
    }
    if (!nima.length) return xato('Hech narsa o‘zgarmadi.')
    const p = await db()
    await p.update({ collection: 'student-orgs', id, data, overrideAccess: true })
    await p.create({ collection: 'xodim-jurnali', data: { tur: 'student-orgs', yozuv: id, amal: 'Matn tahrirlandi', izoh: nima.join(', '), kim }, overrideAccess: true })
    const chat = idsi(o.head)
    return {
      ok: true,
      message: 'Saqlandi. Saytda darhol ko‘rinadi.',
      keyin: async () => void (xabar === true && chat && (await xabarBer(chat, `${toliqNomi(o)}: saytdagi sahifangiz matni Kengash tomonidan tahrirlandi (${nima.join(', ').toLowerCase()}).\n\nKo‘rish va o‘zgartirish: ${SITE}/uz/kabinet/tuzilmam/t${id}`))),
    }
  })
}

/** Yetakchisi tasdiqlagan arizalarga birga guvohnoma berish. Har biri royxatgaOl dan o‘tadi: tasdiqsizi va Kengash o‘zi tekshirishi kerak bo‘lgani o‘tmaydi */
export async function tuzilmaBirga(idlar: number[]): Promise<R> {
  const user = await getUser()
  if (!user || user.role !== 'admin') return xato(await ruxsatYoq())
  const l = [...new Set(Array.isArray(idlar) ? idlar.filter(isId) : [])].slice(0, 50)
  if (!l.length) return xato('Hech narsa tanlanmagan.')
  let n = 0
  const xatolar: string[] = []
  for (const id of l) {
    const r = await tuzilmaRoyxatga(id)
    if (r.ok) n++
    else xatolar.push(r.message)
  }
  return { ok: n > 0, message: [`${n} ta guvohnoma berildi, rahbarlarning Telegramiga yuborilmoqda.`, ...(xatolar.length ? [`${xatolar.length} tasi qoldi: ${xatolar[0]}`] : [])].join(' ') }
}

export async function tuzilmaEslat(joyIn: string): Promise<R> {
  const user = await getUser()
  if (!user || user.role !== 'admin') return xato(await ruxsatYoq())
  const joy = str(joyIn, 300).trim()
  try {
    const y = await amaldagiYetakchi(joy)
    const chat = y && idsi(y.tgChat as number | { id: number } | null)
    if (!y || !chat) return xato('Bu tashkilotda Telegrami ulangan amaldagi yetakchi yo‘q.')
    const n = Number((await (await drizzle()).execute(sql`SELECT count(*) AS n FROM "student_orgs" WHERE "place" = ${joy} AND "scope" = 'ott' AND "status" = 'yetakchida'`)).rows[0]?.n ?? 0)
    if (!n) return xato('Bu tashkilotda javob kutayotgan ariza yo‘q.')
    if (kunlikTolgan(`tuzilma-eslatma:${joy}`, 1)) return xato('Bugun eslatma yuborilgan. Ertaga yana yuborish mumkin.')
    await xabarBer(chat, `Talabalar tuzilmalaridan ${n} ta ariza javobingizni kutmoqda. Tuzilma haqiqatan borligini va ma’lumotlari haqqoniyligini tekshirib, tasdiqlang yoki sababini yozib qaytaring. Guvohnoma Sizning tasdig‘ingizdan keyin beriladi.\n\nKo‘rib chiqish: ${SITE}/uz/yetakchi/tuzilmalar`)
    return { ok: true, message: `Eslatma yuborildi: ${y.name}.` }
  } catch (e) {
    logError('tuzilma-eslatma', e)
    return xato('Yuborib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

/** Yetakchisi tizimda ro‘yxatdan o‘tmagan tashkilot: ariza bergan rahbarlarga nimani kutayotgani va nima qila olishi yoziladi */
export async function tuzilmaTushuntir(joyIn: string): Promise<R> {
  const user = await getUser()
  if (!user || user.role !== 'admin') return xato(await ruxsatYoq())
  const joy = str(joyIn, 300).trim()
  try {
    if (await amaldagiYetakchi(joy)) return xato('Bu tashkilotning yetakchisi ro‘yxatdan o‘tgan. Sahifani yangilang.')
    const r = (await (await drizzle()).execute(sql`SELECT "head_id" AS chat, string_agg("name", ', ' ORDER BY "id") AS nom FROM "student_orgs" WHERE "place" = ${joy} AND "scope" = 'ott' AND "status" = 'yetakchida' AND "head_id" IS NOT NULL GROUP BY 1`)).rows as { chat: number; nom: string }[]
    if (!r.length) return xato('Bu tashkilotda kutayotgan ariza yo‘q.')
    if (kunlikTolgan(`tuzilma-tushuntirish:${joy}`, 1)) return xato('Bugun yuborilgan. Ertaga yana yuborish mumkin.')
    for (const x of r) await xabarBer(Number(x.chat), `Arizangiz bo‘yicha: ${x.nom}.\n\n${yetakchisizMatni(joy)}`)
    return { ok: true, message: `Yuborildi: ${r.length} ta rahbar.` }
  } catch (e) {
    logError('tuzilma-tushuntirish', e)
    return xato('Yuborib bo‘lmadi. Qayta urinib ko‘ring.')
  }
}

export const tuzilmaQaytaYubor = async (id: number): Promise<R> =>
  amal(id, async () => {
    if (kunlikTolgan(`tuzilma-qayta:${id}`, 5)) return xato('Bugun bu guvohnoma bir necha marta yuborilgan.')
    return (await tuzilmaYubor(id, 'Tuzilmangizning guvohnomasi qayta yuborildi.')) ? { ok: true, message: 'Guvohnoma rahbarning Telegramiga yuborildi.' } : xato('Yuborib bo‘lmadi: rahbar botni to‘xtatgan yoki Telegrami ulanmagan.')
  })
