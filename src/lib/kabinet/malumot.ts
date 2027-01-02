import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { suratliAriza } from '@/lib/guvohnoma/lavozim'
import { APPEAL_TYPES } from '@/collections/Appeals'
import { yuqoriBosqichlar } from '@/lib/guvohnoma/bosqich'
import { darajaNomi, guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { lavozim } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { jamiSoat, volDarajaNomi } from '@/lib/guvohnoma/volontyor-daraja'
import { qatnashgan } from '@/lib/tadbir/baza'
import { getYaqinTadbirlar } from '@/lib/cms/tadbirlar'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Achievement, Membership, Officer, TgChat, Volunteer } from '@/payload-types'

export type Rang = 'sariq' | 'yashil' | 'qizil' | 'kul' | 'feruza'
export type ArizaQator = { k: string; t: string; izoh: string; sana: string; holat: string; c: Rang }

const amalda = <T extends Membership | Officer | Volunteer>(l: T[]) => l.find((m) => m.certNo && guvohnomaHolati(m, bugunSana()) === 'haqiqiy') ?? l.find((m) => m.certNo) ?? null

/** Shu Telegram hisobida hech bo‘lmasa bitta ariza bormi: begona odamga bo‘sh kabinet ochilmaydi. Talabalar tuzilmasi rahbariga a’zolik shart emas */
export async function kabinetBormi(chat: number): Promise<boolean> {
  const p = await db()
  const n = await Promise.all((['memberships', 'volunteers', 'officers'] as const).map((collection) => p.count({ collection, where: { tgChat: { equals: chat } }, overrideAccess: true })))
  if (n.some((x) => x.totalDocs > 0)) return true
  const r = await (await drizzle()).execute(sql`SELECT 1 FROM "tg_chats" c WHERE c."id" = ${chat} AND (c."tuzilma" OR EXISTS (SELECT 1 FROM "student_orgs" o WHERE o."head_id" = c."id") OR EXISTS (SELECT 1 FROM "student_org_invites" t WHERE t."tg" = c."chat_id"))`)
  return r.rows.length > 0
}

/** Rad etilmagan a’zoligi yoki arizasi bormi */
export const azolikBormi = async (chat: number): Promise<boolean> =>
  (await (await db()).count({ collection: 'memberships', where: { and: [{ tgChat: { equals: chat } }, { status: { not_equals: 'rad' } }] }, overrideAccess: true })).totalDocs > 0

/** Login — istalgan guvohnomaning raqami. Shu guvohnoma bog‘langan Telegram hisobi qaytadi */
export async function raqamEgasi(raqam: string): Promise<number | null> {
  const p = await db()
  for (const collection of ['memberships', 'volunteers', 'officers'] as const) {
    const m = (await p.find({ collection, where: { certNo: { equals: raqam } }, limit: 1, depth: 0, pagination: false, overrideAccess: true })).docs[0]
    if (m) return typeof m.tgChat === 'number' ? m.tgChat : null
  }
  return null
}

export async function kabinetMalumot(chat: TgChat) {
  const p = await db()
  const o = { limit: 50, depth: 0, pagination: false, overrideAccess: true, sort: '-createdAt' } as const
  const oz = { tgChat: { equals: chat.id } }
  const [azolar, volontyorlar, rahbarlar, murojaatlar, yutuqlar, tadbirlar] = await Promise.all([
    p.find({ collection: 'memberships', where: oz, ...o }).then((r) => r.docs),
    p.find({ collection: 'volunteers', where: oz, ...o }).then((r) => r.docs),
    p.find({ collection: 'officers', where: oz, ...o }).then((r) => r.docs),
    p.find({ collection: 'appeals', where: oz, ...o }).then((r) => r.docs),
    p.find({ collection: 'achievements', where: { chat: { equals: chat.id } }, ...o, limit: 100 }).then((r) => r.docs),
    // bosh sahifa va taqvim bilan bir manba
    getYaqinTadbirlar().then((l) => l.slice(0, 3)),
  ])
  const azo = amalda(azolar)
  const vol = amalda(volontyorlar)
  const rahbar = amalda(rahbarlar)
  // unvon, keyingi bosqich va portfolio uchun faqat amaldagi guvohnomalar; bekor qilingani “Guvohnomalarim”da holati bilan qoladi
  const joriy = <T extends { certRevokedAt?: string | null; status?: string | null; certValidUntil?: string | null }>(x: T | null) => (x && guvohnomaHolati(x, bugunSana()) === 'haqiqiy' ? x : null)
  const amal = { azo: joriy(azo), vol: joriy(vol), rahbar: joriy(rahbar) }
  const bosqichlar = azo ? (await p.find({ collection: 'level-requests', where: { member: { equals: azo.id } }, ...o })).docs : []
  // bekor qilingan volontyor guvohnomasining soatlari kabinet, portfolio va QR sahifada ko‘rinmaydi
  const soatlar = [...((vol && guvohnomaHolati(vol, bugunSana()) !== 'bekor' && vol.hours) || [])].sort((a, b) => b.date.localeCompare(a.date))
  const yil = `${Number(bugunSana().slice(0, 4)) - 1}${bugunSana().slice(4)}`

  const davomat = await qatnashgan(chat.id) // QR kod bilan tasdiqlangan tadbirlari

  const H = { kut: ['Ko‘rib chiqilmoqda', 'sariq'], ha: ['Qabul qilindi', 'yashil'], yoq: ['Rad etildi', 'qizil'] } as const
  const holat = (s: string): readonly [string, Rang] => (s === 'qabul' ? H.ha : s === 'rad' ? H.yoq : H.kut)
  const q = (k: string, t: string, izoh: string, sana: string, [h, c]: readonly [string, Rang]): ArizaQator => ({ k, t, izoh, sana: bugunSana(new Date(sana)), holat: h, c })
  const arizalar = [
    ...azolar.map((m) => q(`a${m.id}`, m.dupOf && m.status === 'tekshir' ? 'Ma’lumotni tuzatish yoki takror ariza' : 'A’zolik arizasi', m.place, m.createdAt, m.certNo && m.status !== 'rad' ? H.ha : holat(m.status))),
    ...volontyorlar.map((v) => q(`v${v.id}`, 'Volontyorlik arizasi', v.dirs, v.createdAt, v.status === 'suhbat' ? ['Suhbatga taklif qilindi', 'feruza'] : holat(v.status))),
    ...rahbarlar.map((r) => q(`r${r.id}`, `${lavozim(r.post).t} guvohnomasi`, r.place, r.createdAt, r.status === 'tavsiya' ? ['OTT yetakchisida', 'feruza'] : holat(r.status))),
    ...bosqichlar.map((b) => q(`b${b.id}`, `“${darajaNomi(b.level)}” bosqichiga ariza`, b.text.slice(0, 90), b.createdAt, b.status === 'tavsiya' ? ['OTT yetakchisida', 'feruza'] : b.status === 'anketa' ? ['Anketani to‘ldiring', 'feruza'] : holat(b.status))),
    ...murojaatlar.map((m) => q(`m${m.id}`, `Murojaat: ${(APPEAL_TYPES.find((t) => t.value === m.type)?.label ?? '').toLocaleLowerCase('uz')}`, m.message.slice(0, 90), m.createdAt, m.status === 'yopildi' ? ['Yopildi', 'yashil'] : H.kut)),
  ].sort((a, b) => b.sana.localeCompare(a.sana))

  // guvohnomasi “qayta olsin” deb almashtirilgan a’zoning avvalgi tadbirlari ham sanaladi: a’zoligi birinchi guvohnomadan boshlanadi
  const azoBoshi = amal.azo ? [amal.azo.certIssuedAt, ...azolar.filter((m) => m.certNo && m.certReissue && m.certRevokedAt && m.status !== 'rad').map((m) => m.certIssuedAt)].filter((x): x is string => !!x).sort()[0] : ''
  const boshi = [yil, azoBoshi ?? ''].sort().at(-1)!
  const egasi = amal.azo ?? amal.vol ?? amal.rahbar ?? azo ?? vol ?? rahbar ?? azolar[0] ?? volontyorlar[0] ?? rahbarlar[0]
  return {
    chat,
    ism: egasi?.name ?? chat.name ?? 'Foydalanuvchi',
    joy: egasi?.place ?? '',
    /** ko‘rib chiqilayotgan koordinator arizalari: suratini shu yerda yangilaydi */
    suratliArizalar: rahbarlar.filter(suratliAriza),
    suratId: [amal.azo, amal.vol, amal.rahbar, azo, vol, rahbar].map((x) => (typeof x?.photo === 'number' ? x.photo : null)).find(Boolean) ?? null,
    azo,
    vol,
    rahbar,
    amal,
    azoKutmoqda: azolar.some((x) => !x.certNo && x.status !== 'rad'),
    volKutmoqda: volontyorlar.some((x) => !x.certNo && x.status !== 'rad'),
    keyingi: amal.azo ? (yuqoriBosqichlar(amal.azo.level)[0] ?? null) : null,
    soatlar,
    jami: jamiSoat(soatlar),
    // “Faol” bosqichi uchun: oxirgi bir yilda va faqat a’zolik guvohnomasi berilgan kundan keyingi tadbirlar
    yillikTadbir: soatlar.filter((s) => s.date >= boshi).length + davomat.filter((s) => s.sana >= boshi).length,
    davomat,
    yutuqlar: yutuqlar as Achievement[],
    tadbirlar,
    arizalar,
    ochiq: arizalar.filter((a) => a.c === 'sariq' || a.c === 'feruza').length,
    unvon: [
      ...(amal.azo ? [{ t: `${darajaNomi(amal.azo.level)}, ${amal.azo.certNo}`, c: 'sariq' as Rang }] : []),
      ...(amal.vol ? [{ t: `${volDarajaNomi(amal.vol.level)}, ${amal.vol.certNo}`, c: 'feruza' as Rang }] : []),
      ...(amal.rahbar ? [{ t: `${lavozim(amal.rahbar.post).t}, ${amal.rahbar.certNo}`, c: 'kul' as Rang }] : []),
    ],
  }
}
export type KabinetMalumot = Awaited<ReturnType<typeof kabinetMalumot>>
