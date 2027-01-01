import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { lavozim, type Lavozim, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { type Bor, koordinatorligi } from './bitta'
import { type Farq, yaqinOdam } from './malumot'
import { ozgarishXabari } from './orin'
import { asosiyIsm, jurnal, koordinatorTop } from './sorov'
import { GUVOHNOMADA, koordinatorTuzat } from './tuzatish'

/**
 * Amaldagi koordinatorning yana bir arizasi (guvohnomasi muddati 30 kun ichida tugaydigan bo‘lsa, bu yangi muddatga ariza va odatdagidek ko‘riladi). U Kengashga bormaydi: yetakchi farqini ko‘rib, yangi ma’lumotni amaldagi
 * guvohnomaga o‘tkazadi yoki arizani yopadi.
 */
type R = { ok: boolean; message: string }
type Fon = (f: () => Promise<unknown>) => void
export type TakrorHolati = { nom: string; raqam: string; /** shu tashkilotdagi va shu Telegramdagi guvohnoma: ma’lumotni o‘tkazish mumkin */ otadi: boolean; farq: Farq[] }

const chatId = (o: Officer) => (typeof o.tgChat === 'number' ? o.tgChat : (o.tgChat?.id ?? null))
const MAYDON = [['lastName', 'Familiyasi'], ['firstName', 'Ismi'], ['patronymic', 'Otasining ismi'], ['direction', 'Yo‘nalishi'], ['faculty', 'Fakulteti'], ['course', 'Kursi'], ['major', 'Ta’lim yo‘nalishi']] as const
const farqi = (e: Officer, a: Officer): Farq[] => [
  ...(e.post === a.post ? [] : [{ k: 'post', t: 'Faoliyat turi', eski: lavozim(e.post).t as string, yangi: lavozim(a.post).t as string }]),
  ...MAYDON.map(([k, t]) => ({ k, t, eski: e[k] ?? '', yangi: a[k] ?? '' })).filter((x) => x.eski !== x.yangi && (x.yangi || x.k === 'direction' || x.k === 'faculty')),
]
const top = async (id: number) => (await db()).findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true }) as Promise<Officer | null>
const amaldagisi = (a: Officer) => koordinatorligi({ chat: chatId(a), phone: a.phone, bundan: a.id }, 'amalda', { kun: uzaytirishKuni() })

/** Shu arizalardan qaysilarining egasida amaldagi koordinator guvohnomasi bo‘lishi mumkin: bitta so‘rov bilan saralanadi, qolganini `takrorHolati` aniqlaydi */
export async function takrorHolatlari(ids: number[]): Promise<Map<number, TakrorHolati | null>> {
  if (!ids.length) return new Map()
  const r = await (await drizzle()).execute(sql`SELECT a."id" FROM "officers" a LEFT JOIN "tg_chats" ac ON ac."id" = a."tg_chat_id" WHERE a."id" IN (SELECT json_array_elements_text(${JSON.stringify(ids)}::json)::int)
    AND EXISTS (SELECT 1 FROM "officers" e LEFT JOIN "tg_chats" ec ON ec."id" = e."tg_chat_id" WHERE e."id" <> a."id" AND e."status" = 'qabul' AND e."cert_no" IS NOT NULL AND e."cert_revoked_at" IS NULL
      AND (e."tg_chat_id" = a."tg_chat_id" OR e."phone" = a."phone" OR ec."phone" = ac."phone"))`)
  const l = new Map<number, TakrorHolati | null>()
  for (const x of r.rows) l.set(Number(x.id), await takrorHolati(Number(x.id)))
  return l
}

export async function takrorHolati(id: number): Promise<TakrorHolati | null> {
  const a = await top(id)
  const bor = a && (await amaldagisi(a))
  if (!bor) return null
  // boshqa tashkilotdagi yoki boshqa hisobdagi guvohnomaning raqami va ma’lumoti bu yetakchiga aytilmaydi
  const e = bor.ozi && bor.place === a.place ? await top(bor.id) : null
  return e ? { nom: [lavozim(e.post).t, e.unit].filter(Boolean).join(': '), raqam: e.certNo ?? '', otadi: true, farq: farqi(e, a) } : { nom: '', raqam: '', otadi: false, farq: [] }
}

async function arizaTop(y: Officer, id: number): Promise<{ a: Officer; bor: Bor } | null> {
  const a = Number.isSafeInteger(id) && id > 0 ? await top(id) : null
  if (!a || a.place !== y.place || a.status !== 'tavsiya' || a.certNo || !YETAKCHI_KORADI.includes(a.post as Lavozim)) return null
  const bor = await amaldagisi(a)
  return bor ? { a, bor } : null
}
async function yop(y: Officer, a: Officer, izoh: string): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`WITH u AS (UPDATE "officers" SET "status" = 'rad', "note" = ${izoh}, "updated_at" = now() WHERE "id" = ${a.id} AND "status" = 'tavsiya' AND "place" = ${y.place} AND "cert_no" IS NULL RETURNING "id")
    INSERT INTO "xodim_jurnali" ("tur", "yozuv", "amal", "izoh", "kim", "updated_at", "created_at") SELECT 'officers', "id", 'Ortiqcha ariza yopildi', ${izoh}, ${`Yetakchi: ${y.name}`}, now(), now() FROM u RETURNING "id"`)
  return !!r.rows.length
}

/** Arizani yopish. Odam koordinator bo‘lmasa — null: ariza odatdagi tartibda ko‘riladi */
export async function takrorYop(y: Officer, id: number, fon: Fon): Promise<R | null> {
  const t = await arizaTop(y, id)
  if (!t) return null
  if (!(await yop(y, t.a, 'Bu odam allaqachon koordinator, bir vaqtda bitta koordinatorlik mumkin.'))) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  const chat = chatId(t.a)
  if (chat) fon(() => xabarBer(chat, `Koordinatorlikka arizangiz yopildi: ${t.a.unit ?? ''}.\nSababi: bir vaqtda bitta koordinatorlik mumkin${t.bor.ozi ? `, Sizda amaldagi guvohnoma bor: ${t.bor.certNo}` : ''}.\n\nMa’lumotni o‘zgartirish kerak bo‘lsa, yoshlar yetakchingizga yozing: /yetakchim`))
  return { ok: true, message: 'Ariza yopildi, arizachiga xabar berildi.' }
}

/** Arizadagi yangi ma’lumot amaldagi guvohnomaga o‘tadi va ariza yopiladi */
export async function takrorOtkaz(y: Officer, id: number, fon: Fon): Promise<R> {
  const t = await arizaTop(y, id)
  const e = t?.bor.ozi ? await koordinatorTop(y, t.bor.id) : null
  if (!t || !e) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan yoki guvohnoma o‘zgargan. Sahifani yangilang.' }
  const { a } = t
  const l = farqi(e, a)
  if (!l.length) return (await takrorYop(y, id, fon)) ?? { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  // guvohnoma boshqa odam nomiga o‘tib ketmaydi: faqat imlo farqi o‘tkaziladi
  if (l.some((x) => x.k === 'lastName' || x.k === 'firstName') && !yaqinOdam(await asosiyIsm(e), a)) return { ok: false, message: 'Arizadagi ism guvohnomadagidan ancha farq qiladi, uni o‘tkazib bo‘lmaydi. Arizani yoping. Familiyasi rasman o‘zgargan bo‘lsa, Kengashga yozing.' }
  const r = await koordinatorTuzat(e, { ...Object.fromEntries(l.filter((x) => x.k !== 'post').map((x) => [x.k, x.yangi])), ...(a.post === e.post ? {} : { post: a.post as Lavozim }) })
  if (!r.ok) return { ok: false, message: r.xato ?? 'Koordinator ma’lumoti shu orada o‘zgardi. Sahifani yangilang.' }
  await yop(y, a, `Ma’lumoti amaldagi guvohnomaga o‘tkazildi: ${r.raqam}.`)
  await jurnal(y, e, 'koordinator', [...l, ...(r.raqam === e.certNo ? [] : [{ k: 'certNo', t: 'Guvohnoma raqami', eski: e.certNo!, yangi: r.raqam }])])
  revalidatePath('/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi', 'page')
  fon(() => ozgarishXabari(y, e, l, l.some((x) => GUVOHNOMADA.includes(x.k)), r.raqam))
  return { ok: true, message: `Guvohnoma yangilandi va egasiga yuborildi, ariza yopildi.${r.raqam === e.certNo ? '' : ` Yangi raqami: ${r.raqam}.`}` }
}
