import 'server-only'

import type { Payload, Where } from 'payload'

import { getVolDirs } from '@/lib/cms/imkoniyatlar'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import type { Volunteer } from '@/payload-types'

import { guvohnomaHolati } from './daraja'
import { bugunSana, yosh } from './muddat'
import { birOdam } from './shaxs-kaliti'
import { yangiKod, yangiToken, yangiVolRaqam } from './raqam'
import { volDarajaNomi, volMuddat, yetishmaydi } from './volontyor-daraja'

const chatId = (v: Pick<Volunteer, 'tgChat'>) => (typeof v.tgChat === 'object' ? v.tgChat?.id : v.tgChat) ?? null

/** 18 yoshga to‘lmagan volontyorga berilmaydigan yo‘nalishlar (Qonunning 12-moddasi) */
export async function yoshCheklovi(birthDate: string | null | undefined): Promise<Set<string>> {
  if (!birthDate || yosh(birthDate, bugunSana()) >= 18) return new Set()
  return new Set((await getVolDirs()).filter((d) => d.age === 18).map((d) => d.t))
}
export const YOSH_XATOSI = 'Favqulodda vaziyatlar yo‘nalishida faqat 18 yoshdan katta volontyorlar ishtirok etadi (Qonunning 12-moddasi).'

/** Shu odamning boshqa amaldagi volontyor guvohnomasi: bitta odamda ikkita raqam va ikkita daftarcha bo‘lmaydi */
export async function volBoshqasi(payload: Payload, v: Volunteer): Promise<Volunteer | null> {
  const chat = chatId(v)
  const or: Where[] = [...(chat ? [{ tgChat: { equals: chat } }] : []), ...(v.birthDate ? [{ birthDate: { equals: v.birthDate } }] : [])]
  if (!or.length) return null
  const r = await payload.find({ collection: 'volunteers', where: { and: [{ id: { not_equals: v.id } }, { status: { equals: 'qabul' } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }, { or }] }, limit: 0, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.find((x) => guvohnomaHolati(x, bugunSana()) === 'haqiqiy' && ((!!chat && chatId(x) === chat) || birOdam(x, v))) ?? null
}
export const volBorMatni = (x: Volunteer) => `Bu odamda amaldagi volontyor guvohnomasi bor: ${x.certNo}. Bitta odamda ikkita guvohnoma bo‘lmaydi.`

/** Shaxsiy sahifa kaliti: eski arizalarda yo‘q, birinchi kerak bo‘lganda beriladi */
export async function volKalit(payload: Payload, v: Volunteer): Promise<string> {
  if (v.certToken) return v.certToken
  const certToken = yangiToken()
  await payload.update({ collection: 'volunteers', id: v.id, data: { certToken }, overrideAccess: true })
  return certToken
}

/**
 * Qabul qilingan volontyorga guvohnoma beradi (birmaBir ichida chaqiriladi). Ma’lumoti to‘liq bo‘lmasa, hech narsa o‘zgarmaydi.
 * Raqami bor bo‘lsa va avval bekor qilingan bo‘lsa, o‘sha raqam tiklanadi; muddati o‘tgan bo‘lsa, bugundan bir yilga beriladi.
 */
export async function volBer(payload: Payload, id: number): Promise<Volunteer | null> {
  const v = await payload.findByID({ collection: 'volunteers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (v?.status !== 'qabul' || yetishmaydi(v).length) return null
  if (v.certNo && !v.certRevokedAt) return v
  if (await volBoshqasi(payload, v)) return null
  const bugun = bugunSana()
  const taqiq = await yoshCheklovi(v.birthDate)
  const direction = [v.direction, ...v.dirs.split('; ')].find((d) => d && !taqiq.has(d))
  if (!direction) return null
  const data = v.certNo
    ? { certRevokedAt: null, ...((v.certValidUntil ?? '9') < bugun ? { certValidUntil: volMuddat(bugun) } : {}) }
    : { level: v.level ?? ('volontyor' as const), direction, certNo: await yangiVolRaqam(payload, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: volMuddat(bugun), certToken: v.certToken || yangiToken(), certCode: yangiKod() }
  return payload.update({ collection: 'volunteers', id, data, depth: 0, overrideAccess: true })
}

/** Botga: yangi guvohnoma; `eski` — avval yuborilgan nusxalari olib tashlanadi */
export async function volYubor(v: Volunteer, kirish: string, eski = false): Promise<void> {
  const chat = chatId(v)
  if (!chat || !v.certNo) return
  if (eski) await guvohnomaOchir(chat, v.certNo, 'yangilandi')
  await guvohnomaYubor(v.id, kirish, 'volontyor')
}
export const VOL_TABRIK = 'Tabriklaymiz! Sizga volontyor guvohnomasi berildi.'

/** Eski shakldagi arizada ma’lumot yetishmaydi: volontyorga to‘ldirish havolasi yuboriladi */
export async function volSora(payload: Payload, v: Volunteer): Promise<boolean> {
  const chat = chatId(v)
  if (!chat) return false
  try {
    const token = await volKalit(payload, v)
    await xabarBer(chat, `Sizga volontyor guvohnomasi beriladi. Uni tayyorlash uchun quyidagilar yetishmaydi: ${yetishmaydi(v).join(', ')}.\n\nMa’lumotlarni pastdagi tugma orqali to‘ldiring, guvohnomangiz shu yerga keladi. Havola shaxsiy, uni boshqalarga bermang.`, [{ text: 'Ma’lumotlarni to‘ldirish', url: `${SITE}/uz/guvohnoma/${token}` }])
    return true
  } catch (e) {
    logError('volontyor-sorov', e)
    return false
  }
}

export const darajaXabari = (v: Volunteer) => (v.level === 'volontyor' ? 'Volontyor guvohnomangiz yangilandi.' : `Tabriklaymiz! Endi Siz ${volDarajaNomi(v.level).toLocaleLowerCase('uz')}siz. Yangi guvohnomangizni yuboramiz, raqami o‘zgarmadi.`)

/** Bekor qilingan guvohnoma botdan olib tashlanadi va egasiga aytiladi */
export async function volBekorXabari(v: Volunteer, sabab = ''): Promise<void> {
  const chat = chatId(v)
  if (!chat || !v.certNo) return
  await guvohnomaOchir(chat, v.certNo)
  await xabarBer(chat, `${v.certNo}-raqamli volontyor guvohnomangiz bekor qilindi.${sabab ? `\nSababi: ${sabab.replace(/\.$/, '')}.\n\n` : ' '}Savolingiz bo‘lsa, shu yerga yozing.`)
}
