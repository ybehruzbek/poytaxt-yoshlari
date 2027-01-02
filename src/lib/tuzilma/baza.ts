import 'server-only'

import { telefonNorm } from '@/lib/telefon'
import { sql } from '@payloadcms/db-postgres'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { toJoriyAlifbo } from '@/lib/alifbo'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { navbatda } from '@/lib/guvohnoma/navbat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { yangiToken, yangiTuzilmaRaqam } from '@/lib/guvohnoma/raqam'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { raqamEgasi } from '@/lib/kabinet/malumot'
import { logError } from '@/lib/log-error'
import { SITE } from '@/lib/seo'
import { botYoqilgan } from '@/lib/tgchat/api'
import { guvohnomaOchir, xabarBer } from '@/lib/tgchat/guvohnoma'
import { db, drizzle, faylYubor } from '@/lib/tgchat/yozish'
import type { MembershipPhoto, StudentOrg, StudentOrgNew } from '@/payload-types'

import { tuzilmaJpeg } from './chizish'
import { type Faollik, faollik } from './faollik'
import { joyi, tarkib, toifasi, toliqNomi, XATLOV } from './tur'

const TO = { overrideAccess: true, pagination: false } as const
export const idsi = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))
export const tuzilmaOl = async (id: number): Promise<StudentOrg | null> => (Number.isSafeInteger(id) && id > 0 ? (await db()).findByID({ collection: 'student-orgs', id, depth: 1, overrideAccess: true, disableErrors: true }) : null)

/** Ismi va tashkiloti amaldagi Ittifoq guvohnomasidan. Guvohnomasi bo‘lmasa — null: tuzilma rahbari uchun a’zolik majburiy emas, ismini o‘zi yozadi */
export type Shaxs = { name: string; place: string; /** guvohnomasidagi surat fayli */ surat: string | null }
export async function shaxsOl(chat: number): Promise<Shaxs | null> {
  const p = await db()
  const o = { where: { tgChat: { equals: chat } }, sort: '-certIssuedAt', limit: 20, depth: 1, ...TO } as const
  const [a, r, v] = await Promise.all([p.find({ collection: 'memberships', ...o }), p.find({ collection: 'officers', ...o }), p.find({ collection: 'volunteers', ...o })])
  const l = [...a.docs, ...r.docs, ...v.docs].filter((x) => x.certNo && x.status !== 'rad' && x.lastName && x.firstName && guvohnomaHolati(x, bugunSana()) === 'haqiqiy')
  const m = l[0]
  const surat = l.map((x) => x.photo).find((x): x is MembershipPhoto => !!x && typeof x === 'object')
  return m ? { surat: surat?.filename ?? null, name: [m.lastName, m.firstName, m.patronymic].filter(Boolean).join(' '), place: ('place' in m && m.place) || '' } : null
}

/**
 * Guvohnomasi Kengash tomonidan bekor qilingan va boshqa amaldagisi yo‘q. Hech qachon a’zo bo‘lmagan odam bunga kirmaydi: unga a’zolik shart emas,
 * lekin guvohnomasi bekor qilingan odam tuzilma nomidan ish yurita olmaydi.
 */
export async function bekorQilingan(chat: number): Promise<boolean> {
  if (await shaxsOl(chat)) return false
  const r = await (await drizzle()).execute(sql`SELECT 1 FROM "memberships" WHERE "tg_chat_id" = ${chat} AND "cert_revoked_at" IS NOT NULL UNION ALL SELECT 1 FROM "officers" WHERE "tg_chat_id" = ${chat} AND "cert_revoked_at" IS NOT NULL UNION ALL SELECT 1 FROM "volunteers" WHERE "tg_chat_id" = ${chat} AND "cert_revoked_at" IS NOT NULL LIMIT 1`)
  return r.rows.length > 0
}

/** Nomlarni solishtirish uchun: katta-kichik harf, qo‘shtirnoq va tashkiliy shakl so‘zlari hisobga olinmaydi */
export const nomKaliti = (s: string) =>
  s.toLowerCase().replace(/[‘’ʼ'`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').replace(/\b(talabalar|klubi?|togaragi?|uyushmasi|assotsiatsiyasi|hamjamiyati|harakati|guruhi|jamoasi|jamiyati|kengashi|student|club|union)\b/g, ' ').replace(/\s+/g, '').trim()
export async function oxshashlar(o: Pick<StudentOrg, 'id' | 'kalit' | 'place'>): Promise<{ id: number; name: string; place: string; status: StudentOrg['status'] }[]> {
  if (!o.kalit || o.kalit.length < 3) return []
  const r = await (await drizzle()).execute(sql`SELECT "id", "name", COALESCE("place", '') AS place, "status"::text AS status FROM "student_orgs" WHERE "id" <> ${o.id} AND "status" NOT IN ('rad', 'bekor') AND "kalit" = ${o.kalit} ORDER BY "place" = ${o.place ?? ''} DESC LIMIT 5`)
  return r.rows.map((x) => ({ id: Number(x.id), name: String(x.name), place: String(x.place), status: x.status as StudentOrg['status'] }))
}

/**
 * Ariza keyingi bosqichga. Bitta tashkilotdagi tuzilmani har doim o‘sha yerning yoshlar yetakchisi tasdiqlaydi. Yetakchi tizimda hali ro‘yxatdan
 * o‘tmagan bo‘lsa (`y` bo‘sh), ariza uni kutib turadi: Kengashga o‘tmaydi (foydalanuvchi qarori, 2027-01-02). Kengroq qamrovdagisi Kengashga boradi
 */
export async function keyingiBosqich(o: { scope: StudentOrg['scope']; place?: string | null }) {
  if (o.scope !== 'ott' || !o.place) return { status: 'kengashda' as const, y: null }
  return { status: 'yetakchida' as const, y: await amaldagiYetakchi(o.place) }
}
/** Yetakchisi tizimda ro‘yxatdan o‘tmagan tuzilma rahbariga: nimani kutayotgani va nima qila olishi */
export const yetakchisizMatni = (place: string) =>
  `${place} yoshlar yetakchisi tizimimizda hali ro‘yxatdan o‘tmagan. U ro‘yxatdan o‘tib, kabinetini ochgach, arizangiz unga ko‘rinadi. Yetakchi tuzilmangizni tekshirib, tavsiya bergandan keyin Kengash Sizga rasmiy guvohnoma beradi.\n\nJarayon tezlashishi uchun shu havolani yetakchingizga yuboring: ${SITE}/uz/boglanish/yetakchi-guvohnomasi`

/** Tuzilma guvohnomasi rahbarning Telegramiga boradi */
export async function tuzilmaYubor(id: number, kirish = 'Tabriklaymiz! Tuzilmangiz ro‘yxatdan o‘tkazildi.'): Promise<boolean> {
  const o = await tuzilmaOl(id)
  const c = o && idsi(o.head) ? await (await db()).findByID({ collection: 'tg-chats', id: idsi(o.head)!, depth: 0, overrideAccess: true, disableErrors: true }) : null
  if (!o?.certNo || o.status !== 'qabul' || !c || c.blocked || !botYoqilgan()) return false
  try {
    const data = await navbatda(() => tuzilmaJpeg(o), 'karta')
    await faylYubor(c, { data, nom: `guvohnoma-${o.certNo}.jpg`, tur: 'image/jpeg', rasm: true, tugmalar: [{ text: 'Tuzilmam', url: `${SITE}/uz/kabinet/tuzilmam/t${o.id}` }] }, `${kirish}\nReyestr raqami: ${o.certNo}\n\nChop etiladigan nusxasi kabinetingizning “Tuzilmam” bo‘limida.`)
    return true
  } catch (e) {
    logError('tuzilma-guvohnoma', e)
    return false
  }
}

export type Natija = { ok: boolean; message: string; keyin?: () => Promise<unknown> }
const xato = (message: string): Natija => ({ ok: false, message })

/**
 * Guvohnoma berishdan oldingi to‘siq: tuzilma haqiqatan borligini va ma’lumoti haqqoniyligini joyidagi yoshlar yetakchisi tasdiqlaydi.
 * Faqat bitta tashkilotdan keng qamrovda bu ishni Kengash o‘zi bajaradi va shuni belgilaydi (`ozi`).
 */
export async function tasdiqTosigi(o: Pick<StudentOrg, 'scope' | 'place' | 'status' | 'leaderView' | 'leaderAt'>): Promise<{ tur: 'yetakchi' | 'ozi' | null; matn: string }> {
  if (o.scope === 'ott' && o.leaderAt && o.status === 'kengashda') return o.leaderView === 'doimiy' || o.leaderView === 'bazan' ? { tur: null, matn: '' } : { tur: 'yetakchi', matn: 'Yoshlar yetakchisi tuzilma ishlashini tasdiqlamagan. Guvohnoma berilmaydi.' }
  if (o.scope !== 'ott' || !o.place) return { tur: 'ozi', matn: 'Qamrovi bitta tashkilotdan keng. Tuzilmani Kengash o‘zi tekshiradi.' }
  const y = await amaldagiYetakchi(o.place)
  return { tur: 'yetakchi', matn: y ? `Avval yoshlar yetakchisi tasdiqlashi kerak: ${y.name}.` : 'Yoshlar yetakchisi tizimda hali ro‘yxatdan o‘tmagan. U kabinetini ochib, tuzilmani tasdiqlagach, guvohnoma beriladi.' }
}

/** Reyestrga kiritish va guvohnoma berish. Birma-bir bajariladi: ikki marta bosilsa ham bitta raqam chiqadi */
export const royxatgaOl = (id: number, kim: string, ozi = false): Promise<Natija> =>
  birmaBir(async () => {
    const o = await tuzilmaOl(id)
    if (!o || (o.status !== 'kengashda' && o.status !== 'yetakchida')) return xato('Bu ariza allaqachon ko‘rib chiqilgan.')
    const tosiq = await tasdiqTosigi(o)
    if (tosiq.tur === 'yetakchi') return xato(tosiq.matn)
    if (tosiq.tur === 'ozi' && !ozi) return xato('Tuzilma borligi, rahbari va ma’lumotlari tekshirilganini belgilang.')
    const bosh = idsi(o.head)
    if (!bosh) return xato('Rahbarning Telegram hisobi ulanmagan.')
    if (await bekorQilingan(bosh)) return xato('Rahbarning guvohnomasi bekor qilingan. Avval shu masalani hal qiling yoki boshqa rahbar ariza bersin.')
    const p = await db()
    const certNo = await yangiTuzilmaRaqam(p, Number(bugunSana().slice(0, 4)))
    await p.update({ collection: 'student-orgs', id, data: { status: 'qabul', certNo, certIssuedAt: new Date().toISOString(), decidedBy: kim, decidedAt: new Date().toISOString(), reason: null }, overrideAccess: true })
    return { ok: true, message: `Ro‘yxatdan o‘tkazildi: ${certNo}. Guvohnoma rahbarning Telegramiga yuboriladi.`, keyin: () => tuzilmaYubor(id) }
  })

/**
 * Rahbarni almashtirish: yangi rahbar Ittifoq guvohnomasi raqami yoki botda tasdiqlangan telefon raqami bilan topiladi. A’zo bo‘lmasa, ismini
 * xodim yozadi. Eski rahbardagi guvohnoma havolasi yopiladi
 */
export const rahbarQoy = (id: number, raqam: string, ismi = ''): Promise<Natija> =>
  birmaBir(async () => {
    const o = await tuzilmaOl(id)
    if (!o || o.status !== 'qabul') return xato('Tuzilma ro‘yxatda emas.')
    const tel = /[-–]/.test(raqam) && !raqam.trim().startsWith('+') ? null : telefonNorm(raqam)
    const egalari = tel ? (await (await db()).find({ collection: 'tg-chats', where: { phone: { equals: tel } }, limit: 2, depth: 0, ...TO })).docs : []
    if (tel && egalari.length !== 1) return xato(egalari.length ? 'Bu telefon raqami bir nechta Telegram hisobida bor. Guvohnoma raqamini yozing.' : 'Bu telefon raqami botda topilmadi. U odam avval botga kirib, raqamini tasdiqlashi kerak.')
    const chat = tel ? egalari[0].id : await raqamEgasi(raqam.trim().toUpperCase())
    const azo = chat ? await shaxsOl(chat) : null
    if (!chat || (!tel && !azo)) return xato('Bunday raqamli amaldagi guvohnoma topilmadi yoki uning Telegrami ulanmagan.')
    if (!azo && (await bekorQilingan(chat))) return xato('Bu odamning guvohnomasi bekor qilingan.')
    const nom = azo?.name ?? toJoriyAlifbo(ismi.replace(/\s+/g, ' ').trim()).slice(0, 120)
    if (nom.split(' ').length < 2) return xato('Bu odam Ittifoq a’zosi emas: familiyasi va ismini ham yozing.')
    const avval = idsi(o.head)
    if (avval === chat) return xato('Bu odam hozir ham shu tuzilma rahbari.')
    await (await db()).update({ collection: 'student-orgs', id, data: { head: chat, certToken: yangiToken(), headName: nom, headPhone: tel, headSince: Number(bugunSana().slice(0, 4)), headPublic: false, headAbout: null, headStudy: null, headBirthDate: null, headBirthRegion: null, headBirthDistrict: null }, overrideAccess: true })
    return {
      ok: true,
      message: `Yangi rahbar: ${nom}. Guvohnoma uning Telegramiga yuboriladi.`,
      keyin: async () => {
        if (avval && o.certNo) {
          await guvohnomaOchir(avval, o.certNo, 'rahbar')
          await xabarBer(avval, `“${o.name}” tuzilmasining rahbari almashtirildi. Endi uning sahifasi va guvohnomasini yangi rahbar boshqaradi. Tuzilma ro‘yxatda qoladi, Sizning a’zoligingizga bu ta’sir qilmaydi.\n\nXatolik bo‘lsa, shu yerga yozing.`)
        }
        await tuzilmaYubor(id, `Siz “${o.name}” tuzilmasining rahbari etib belgilandingiz. Tuzilma guvohnomasi endi Sizda.`)
      },
    }
  })

/** Reyestrdan chiqarish: tuzilma sahifasi yopiladi, guvohnomasi bekor bo‘ladi */
export async function royxatdanChiqar(id: number, sabab: string, kim: string): Promise<Natija> {
  const r = await (await drizzle()).execute(sql`UPDATE "student_orgs" SET "status" = 'bekor', "reason" = ${sabab}, "decided_by" = ${kim}, "decided_at" = now(), "updated_at" = now() WHERE "id" = ${id} AND "status" = 'qabul' RETURNING "id"`)
  if (!r.rows.length) return xato('Tuzilma ro‘yxatda emas.')
  const o = (await tuzilmaOl(id))!
  return {
    ok: true,
    message: 'Tuzilma ro‘yxatdan chiqarildi, guvohnomasi bekor bo‘ldi.',
    keyin: async () => {
      const bosh = idsi(o.head)
      if (!bosh) return
      if (o.certNo) await guvohnomaOchir(bosh, o.certNo)
      await xabarBer(bosh, `Tuzilmangiz reyestrdan chiqarildi: ${toliqNomi(o)}.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nSavolingiz bo‘lsa, shu yerga yozing.`)
    },
  }
}

/* ---------- O‘qish ---------- */
const QATOR = sql`o."id", o."status"::text AS status, o."name", o."kind", o."direction", o."scope"::text AS scope, COALESCE(o."place", '') AS place, o."logo_id", o."cert_no", o."head_name", o."created_at", o."size", o."founded", o."works", o."often", o."leader_view", o."leader_name", o."leader_at", o."head_role", o."team", o."goal", o."official", o."total", o."needs", o."problem", (SELECT p."id" FROM "student_org_photos" p JOIN "student_org_news" n ON n."id" = p."news_id" WHERE n."org_id" = o."id" AND n."status" = 'qabul' ORDER BY n."day" DESC, n."id" DESC, p."id" LIMIT 1) AS surat, (SELECT json_agg(n."day") FROM "student_org_news" n WHERE n."org_id" = o."id" AND n."status" = 'qabul') AS news`
export type TuzilmaQator = { id: number; status: StudentOrg['status']; name: string; toliq: string; kind: string; direction: string; scope: string; place: string; logo: boolean; certNo: string; rahbar: string; unvon: string; sana: string; size: number; founded: number; goal: string; often: string; /** oxirgi yangilik surati */ surat: number | null; /** boshqaruvda rahbardan tashqari necha kishi */ tarkib: number; official: string; total: number; needs: string[]; muammo: string; f: Faollik; /** tuzilma borligini tasdiqlagan yetakchi va xulosasi; tasdiqlanmagan bo‘lsa, bo‘sh */ yetakchi: string; xulosa: string }
const qator = (x: Record<string, unknown>): TuzilmaQator => ({
  id: Number(x.id), status: x.status as StudentOrg['status'], name: String(x.name), toliq: toliqNomi({ name: String(x.name), kind: String(x.kind) }), kind: String(x.kind), direction: String(x.direction), scope: String(x.scope), place: String(x.place), logo: !!x.logo_id, certNo: String(x.cert_no ?? ''), rahbar: String(x.head_name), unvon: String(x.head_role ?? ''), sana: new Date(String(x.created_at)).toISOString(), size: Number(x.size), founded: Number(x.founded), goal: String(x.goal), often: String(x.often ?? ''), surat: x.surat ? Number(x.surat) : null, tarkib: tarkib(x.team).length, official: String(x.official ?? ''), total: Number(x.total) || 0, needs: Array.isArray(x.needs) ? x.needs.map(String) : [], muammo: String(x.problem ?? ''), yetakchi: x.leader_at ? String(x.leader_name ?? '') : '', xulosa: x.leader_at ? String(x.leader_view ?? '') : '',
  f: faollik({ team: x.team, works: x.works, size: Number(x.size), often: x.often as string | null, founded: Number(x.founded), scope: String(x.scope), leaderView: x.leader_view as string | null, news: (x.news as string[] | null) ?? [] }, bugunSana()),
})
const ol = async (shart: ReturnType<typeof sql>, tartib = sql`o."created_at"`, cheg = 500) => (await (await drizzle()).execute(sql`SELECT ${QATOR} FROM "student_orgs" o WHERE ${shart} ORDER BY ${tartib} LIMIT ${cheg}`)).rows.map(qator)

/** Saytdagi karta uchun kerakli qismi: baho va rahbar ismi brauzerga yuborilmaydi */
export const kartaQatori = (x: TuzilmaQator) => ({ id: x.id, no: x.certNo, nom: x.toliq, joy: joyi(x), toifa: toifasi(x).v, kind: x.kind, direction: x.direction, logo: x.logo, azo: x.size, goal: x.goal.slice(0, 220), surat: x.surat })

/** Saytdagi ochiq reyestr */
export const reyestr = () => ol(sql`o."status" = 'qabul'`, sql`o."name"`, 5000)
export const ottTuzilmalari = (place: string) => ol(sql`o."place" = ${place} AND o."status" IN ('yetakchida', 'kengashda', 'tuzatish', 'qabul')`, sql`o."status" = 'yetakchida' DESC, o."created_at" DESC`)
export const hammaTuzilmalar = () => ol(sql`true`, sql`o."created_at"`, 5000)
/** Ro‘yxatdagi tuzilmalarning guvohnomasi rahbarning Telegramiga qachon yetgani va rahbar suhbati */
export async function guvohnomasiYetgan(): Promise<Map<number, { chat: number; yetdi: string | null; blok: boolean }>> {
  const r = await (await drizzle()).execute(sql`SELECT o."id", o."head_id" chat, COALESCE(c."blocked", false) blok, (SELECT max(m."created_at") FROM "tg_messages" m WHERE m."chat_id" = o."head_id" AND m."dir" = 'out' AND m."file_name" = 'guvohnoma-' || o."cert_no" || '.jpg') yetdi
    FROM "student_orgs" o JOIN "tg_chats" c ON c."id" = o."head_id" WHERE o."status" = 'qabul' AND o."cert_no" IS NOT NULL`)
  return new Map(r.rows.map((x) => [Number(x.id), { chat: Number(x.chat), yetdi: x.yetdi ? new Date(x.yetdi as string).toISOString() : null, blok: !!x.blok }]))
}
export const rahbarligim = (chat: number) => ol(sql`o."head_id" = ${chat} AND o."status" <> 'bekor'`, sql`o."created_at" DESC`, 20)
export const raqamBoyicha = async (no: string): Promise<StudentOrg | null> => (/^T-\d{4}-\d{4,6}$/.test(no) ? ((await (await db()).find({ collection: 'student-orgs', where: { and: [{ certNo: { equals: no } }, { status: { equals: 'qabul' } }] }, limit: 1, depth: 1, ...TO })).docs[0] ?? null) : null)

/** QR kod bo‘yicha tuzilma guvohnomasi. Bekor bo‘lgani ham topiladi, holati aytiladi */
export async function kodBoyicha(kod: string): Promise<{ no: string; holat: 'haqiqiy' | 'bekor'; qator: [string, string][] } | null> {
  if (!/^[A-Z2-9]{12}$/.test(kod)) return null
  const o = (await (await db()).find({ collection: 'student-orgs', where: { certCode: { equals: kod } }, limit: 1, depth: 0, ...TO })).docs[0]
  return o?.certNo ? { no: o.certNo, holat: o.status === 'qabul' ? 'haqiqiy' : 'bekor', qator: [['Tuzilma', toliqNomi(o)], ['Faoliyat joyi', joyi(o)], ['Ro‘yxatga olingan sana', bugunSana(new Date(o.certIssuedAt!))]] } : null
}

/* ---------- Yangiliklar ---------- */
export type Yangilik = { id: number; org: number; status: StudentOrgNew['status']; title: string; text: string; day: string; link: string; reason: string; suratlar: number[]; nom: string; direction: string; logo: boolean }
async function yangilikOl(shart: ReturnType<typeof sql>, cheg = 60): Promise<Yangilik[]> {
  const r = await (await drizzle()).execute(sql`SELECT n."id", n."org_id", n."status"::text AS status, n."title", n."text", n."day", n."link", n."reason", o."name", o."kind", o."direction", o."logo_id", (SELECT json_agg(p."id" ORDER BY p."id") FROM "student_org_photos" p WHERE p."news_id" = n."id") AS suratlar
    FROM "student_org_news" n JOIN "student_orgs" o ON o."id" = n."org_id" WHERE ${shart} ORDER BY n."day" DESC, n."id" DESC LIMIT ${cheg}`)
  return r.rows.map((x) => ({ id: Number(x.id), org: Number(x.org_id), status: x.status as Yangilik['status'], title: String(x.title), text: String(x.text), day: String(x.day), link: String(x.link ?? ''), reason: String(x.reason ?? ''), suratlar: ((x.suratlar as number[] | null) ?? []).map(Number), nom: toliqNomi({ name: String(x.name), kind: String(x.kind) }), direction: String(x.direction), logo: !!x.logo_id }))
}
/** Saytdagi sahifada: faqat tasdiqlangani */
export const yangiliklari = (org: number) => yangilikOl(sql`n."org_id" = ${org} AND n."status" = 'qabul' AND o."status" = 'qabul'`)
export const hammaYangiligi = (org: number) => yangilikOl(sql`n."org_id" = ${org}`, 100)
export const kutayotganYangiliklar = (place?: string) => yangilikOl(place ? sql`n."status" = 'kutmoqda' AND o."status" = 'qabul' AND o."scope" = 'ott' AND o."place" = ${place}` : sql`n."status" = 'kutmoqda' AND o."status" = 'qabul'`, 200)

/** Yangilikka qaror: yetakchi (faqat o‘z tashkiloti, `place`) yoki Kengash. Chiqqan yangilikni ham keyin olib tashlash mumkin */
export async function yangilikQaror(id: number, ha: boolean, sabab: string, kim: string, place?: string): Promise<Natija> {
  const r = await (await drizzle()).execute(sql`UPDATE "student_org_news" n SET "status" = ${ha ? 'qabul' : 'rad'}::"enum_student_org_news_status", "reason" = ${ha ? null : sabab}, "decided_by" = ${kim}, "decided_at" = now(), "updated_at" = now()
    FROM "student_orgs" o WHERE n."id" = ${id} AND o."id" = n."org_id" AND o."status" = 'qabul' AND ${ha ? sql`n."status" = 'kutmoqda'` : sql`n."status" IN ('kutmoqda', 'qabul')`} ${place ? sql`AND o."scope" = 'ott' AND o."place" = ${place}` : sql``} RETURNING n."title", o."head_id" AS chat, o."cert_no", o."id" AS org`)
  const x = r.rows[0]
  if (!x) return xato('Bu yangilik allaqachon ko‘rib chiqilgan.')
  return {
    ok: true,
    message: ha ? 'Yangilik saytda chiqdi.' : 'Yangilik chiqarilmadi, sababi rahbarga yuboriladi.',
    keyin: async () => void (x.chat && (await xabarBer(Number(x.chat), ha ? `Tuzilmangiz yangiligi saytda chiqdi: ${x.title}.\n\nKo‘rish: ${SITE}/uz/faoliyat/talabalar-tuzilmalari/${String(x.cert_no).toLowerCase()}` : `Tuzilmangiz yangiligi saytga chiqarilmadi: ${x.title}.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nTuzatib, qaytadan yuborishingiz mumkin: ${SITE}/uz/kabinet/tuzilmam/t${x.org}-yangilik`))),
  }
}

/* ---------- Taklif qilingan rahbarlar ---------- */
export type Taklif = { id: number; name: string; kind: string; direction: string; place: string; founded: number; size: number; person: string; role: string; username: string; javob: 'ariza' | 'ishlamaydi' | 'rahbar_emas' | ''; /** botimizga kirgan */ bot: boolean; org: number | null; /** yetakchining xatlov javobi */ yetakchi: string; yetakchiIsmi: string }
const taklifOl = async (shart: ReturnType<typeof sql>, cheg = 50): Promise<Taklif[]> =>
  (await (await drizzle()).execute(sql`SELECT t.*, t."javob"::text AS jv, EXISTS (SELECT 1 FROM "tg_chats" c WHERE c."chat_id" = t."tg") AS bot FROM "student_org_invites" t WHERE ${shart} ORDER BY t."place", t."name", t."id" LIMIT ${cheg}`)).rows.map((x) => ({
    id: Number(x.id), name: String(x.name), kind: String(x.kind ?? ''), direction: String(x.direction ?? ''), place: String(x.place ?? ''), founded: Number(x.founded) || 0, size: Number(x.size) || 0, person: String(x.person ?? ''), role: String(x.role ?? ''), username: String(x.username ?? ''), javob: (x.jv as Taklif['javob'] | null) ?? '', bot: !!x.bot, org: x.org_id ? Number(x.org_id) : null, yetakchi: String(x.yetakchi_javob ?? ''), yetakchiIsmi: String(x.yetakchi_ismi ?? ''),
  }))
/** Shu odamga atalgan, hali javob berilmagan takliflar */
export const takliflarim = (chat: string) => taklifOl(sql`t."tg" = ${chat} AND t."javob" IS NULL`)
export const hammaTakliflar = () => taklifOl(sql`true`, 5000)
/** Yetakchi uchun: o‘z tashkilotidagi, hali ariza bermagan tuzilmalar. Yozgan kishining Telegrami berilmaydi */
export const ottTakliflari = (place: string) => taklifOl(sql`t."place" = ${place} AND (t."javob" IS NULL OR t."javob" = 'rahbar_emas')`, 200)
/** Bir xil nomli yozuvlar (bir tuzilmani bir necha kishi yozgan) birga belgilanadi */
export async function xatlovJavobi(id: number, place: string, javob: string, kim: string): Promise<boolean> {
  if (!XATLOV.some((x) => x.v === javob)) return false
  return (await (await drizzle()).execute(sql`UPDATE "student_org_invites" t SET "yetakchi_javob" = ${javob}, "yetakchi_ismi" = ${kim}, "yetakchi_at" = now(), "updated_at" = now() FROM "student_org_invites" s WHERE s."id" = ${id} AND s."place" = ${place} AND t."place" = s."place" AND t."name" = s."name" RETURNING t."id"`)).rows.length > 0
}
export async function taklifJavobi(id: number, chat: string, javob: 'ariza' | 'ishlamaydi' | 'rahbar_emas', org: number | null = null): Promise<boolean> {
  return (await (await drizzle()).execute(sql`UPDATE "student_org_invites" SET "javob" = ${javob}::"enum_student_org_invites_javob", "javob_at" = now(), "org_id" = ${org}, "updated_at" = now() WHERE "id" = ${id} AND "tg" = ${chat} AND "javob" IS NULL RETURNING "id"`)).rows.length > 0
}
