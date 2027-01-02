'use server'

import { sql } from '@payloadcms/db-postgres'

import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import { type Natija, rahbarQoy, royxatdanChiqar, royxatgaOl, yangilikQaror } from '@/lib/tuzilma/baza'
import { toliqNomi } from '@/lib/tuzilma/tur'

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
