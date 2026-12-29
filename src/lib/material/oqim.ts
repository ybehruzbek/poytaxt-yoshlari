import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import sharp from 'sharp'

import { boshSlug } from '@/lib/boshqaruv/docs'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { logError } from '@/lib/log-error'
import { materialYoqilgan } from '@/lib/material/yoqilgan'
import { qulfdaYangila } from '@/lib/qulf'
import { slugifyUz } from '@/lib/slugify'
import { SITE } from '@/lib/seo'
import { botYoqilgan, tg } from '@/lib/tgchat/api'
import { db, drizzle } from '@/lib/tgchat/yozish'
import { yetakchiChati } from '@/lib/yetakchi/azolar'
import type { Farq } from '@/lib/yetakchi/malumot'
import { kabinetTugmasi } from '@/lib/yetakchi/suhbat'
import type { OrgLog, OrgMaterial, User } from '@/payload-types'

import { blok, haftalikXabar } from './holat'
import { maqola } from './lexical'
import { type Baho, bahoJami, type Holat, ishMuddati, MAYDON, type Mazmun, oxshashlik, type Rasm, tekshiruv, turi, type Tur, youtubeId } from './tur'

export const RASM_PAPKA = path.join(process.cwd(), 'private-uploads/materiallar')
export const HAFTALIK = 2 // e’londan tashqari
const QULF = 30 * 60_000
export const idOl = (x: number | { id: number } | null | undefined) => (x && typeof x === 'object' ? x.id : (x ?? null))

export type Kim = { tomon: OrgLog['side']; ism: string }
export async function jurnal(material: number, kim: Kim, act: string, note?: string, data?: Farq[]): Promise<void> {
  await (await db()).create({ collection: 'org-logs', data: { material, side: kim.tomon, by: kim.ism, act, note: note || undefined, data: data?.length ? data : undefined }, overrideAccess: true })
}
export const tarix = async (material: number) => (await (await db()).find({ collection: 'org-logs', where: { material: { equals: material } }, sort: '-createdAt', limit: 200, depth: 0, pagination: false, overrideAccess: true })).docs

export async function materialTop(id: number): Promise<OrgMaterial | null> {
  return Number.isSafeInteger(id) && id > 0 ? (await db()).findByID({ collection: 'org-materials', id, depth: 1, overrideAccess: true, disableErrors: true }) : null
}

export const mazmunOl = (m: OrgMaterial): Mazmun => ({
  title: m.title ?? '',
  excerpt: m.excerpt ?? '',
  body: m.body ?? '',
  eventDate: m.eventDate ?? '',
  eventPlace: m.eventPlace ?? '',
  albumType: m.albumType ?? '',
  video: m.video ?? '',
  authorName: m.authorName ?? '',
  photos: (m.photos ?? []).flatMap((p): Rasm[] => (idOl(p.photo) ? [{ id: idOl(p.photo)!, alt: p.alt ?? '' }] : [])),
  rozi: !!m.rozi,
  huquq: !!m.huquq,
  togri: !!m.togri,
  voyaga: !!m.voyaga,
})
const MATNLI = ['title', 'excerpt', 'body', 'eventDate', 'eventPlace', 'albumType', 'video', 'authorName'] as const
export function farqOl(eski: Mazmun, yangi: Mazmun): Farq[] {
  const r: Farq[] = MATNLI.filter((k) => eski[k] !== yangi[k]).map((k) => ({ k, t: MAYDON[k], eski: eski[k], yangi: yangi[k] }))
  const rasm = (m: Mazmun) => m.photos.map((p) => `${p.id}:${p.alt}`).join('|')
  if (rasm(eski) !== rasm(yangi)) r.push({ k: 'photos', t: 'Rasmlar', eski: `${eski.photos.length} ta`, yangi: `${yangi.photos.length} ta` })
  return r
}

/** Mazmunni saqlaydi: faqat berilgan holatlarda. Shu orada holat o‘zgargan bo‘lsa — false */
export async function mazmunSaqla(id: number, m: Mazmun, holatlar: Holat[]): Promise<boolean> {
  return qulfdaYangila(
    'org-materials',
    id,
    { ...Object.fromEntries(MATNLI.map((k) => [k, m[k] || null])), photos: m.photos.map((p) => ({ photo: p.id, alt: p.alt })), rozi: m.rozi, huquq: m.huquq, togri: m.togri, voyaga: m.voyaga },
    sql`"status"::text IN (${sql.join(holatlar.map((x) => sql`${x}`), sql`, `)})`,
  )
}

/** Holatni bitta amal bilan almashtiradi: ikki kishi bir vaqtda qaror qilmaydi */
export async function holatOt(id: number, dan: Holat[], ga: Holat): Promise<boolean> {
  const r = await (await drizzle()).execute(sql`UPDATE "org_materials" SET "status" = ${ga}::"enum_org_materials_status", "updated_at" = now() WHERE "id" = ${id} AND "status"::text IN (${sql.join(dan.map((x) => sql`${x}`), sql`, `)}) RETURNING "id"`)
  return r.rows.length > 0
}

/** Shu haftada birinchi marta yuborilgan materiallar (e’londan tashqari): dushanbadan, Toshkent vaqti */
export async function haftadagi(place: string): Promise<number> {
  const r = await (await drizzle()).execute(sql`SELECT count(*) n FROM "org_materials" WHERE "place" = ${place} AND "kind" <> 'elon' AND "first_sent_at" >= date_trunc('week', now() AT TIME ZONE 'Asia/Tashkent') AT TIME ZONE 'Asia/Tashkent'`)
  return Number(r.rows[0]?.n ?? 0)
}

/** Yuborish: tekshiruv ro‘yxati serverda qayta o‘tkaziladi */
export async function yubor(m: OrgMaterial, kim: Kim): Promise<string | null> {
  const x = mazmunOl(m)
  const yoq = tekshiruv(m.kind as Tur, x).find((t) => t.shart && !t.ok)
  if (yoq) return `Yuborib bo‘lmaydi: ${yoq.t.toLocaleLowerCase('uz')}.`
  const b = await blok(m.place)
  if (b) return `Material yuborish ${new Date(b.until).toLocaleDateString('ru-RU', { timeZone: 'Asia/Tashkent' })} gacha to‘xtatilgan. Sababi: ${b.reason}`
  const d = await drizzle()
  const hozir = new Date()
  const due = ishMuddati(hozir, turi(m.kind).soat)
  // chegara va yuborish bitta qulf ostida: ikki oynadan birdan yuborib, chegaradan o‘tib bo‘lmaydi
  const r = await d.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${`material:${m.place}`}))`)
    if (m.kind !== 'elon' && !m.firstSentAt && (await haftadagi(m.place)) >= HAFTALIK) return 'chegara'
    const u = await tx.execute(sql`UPDATE "org_materials" SET "status" = 'navbatda', "ready" = false, "sent_at" = now(), "first_sent_at" = COALESCE("first_sent_at", now()), "due_at" = ${due.toISOString()}::timestamptz, "reviewer_id" = NULL, "review_at" = NULL, "updated_at" = now() WHERE "id" = ${m.id} AND "status" IN ('qoralama', 'qaytarildi') RETURNING "id"`)
    return u.rows.length ? 'ok' : 'holat'
  })
  if (r === 'chegara') return `Bu hafta ${HAFTALIK} ta material yuborilgan. Keyingisini dushanbadan yuborishingiz mumkin (e’lonlar cheklanmaydi).`
  if (r === 'holat') return 'Material shu orada yuborilgan yoki o‘zgargan. Sahifani yangilang.'
  await jurnal(m.id, kim, m.status === 'qaytarildi' ? 'Tuzatib, qayta yubordi' : 'Tekshiruvga yubordi')
  return null
}

export type Oxshash = { id: number; title: string; org: string; foiz: number; href: string }
/** Oxirgi 90 kundagi yangilik va materiallar orasidan o‘xshashi: sarlavha va mazmun bo‘yicha */
export async function oxshashlar(m: { id: number; title?: string | null; excerpt?: string | null }): Promise<Oxshash[]> {
  if ((m.title ?? '').trim().length < 10) return []
  const d = await drizzle()
  const [n, o] = await Promise.all([
    d.execute(sql`SELECT n."id", l."title", l."excerpt", n."org", n."slug" FROM "news" n JOIN "news_locales" l ON l."_parent_id" = n."id" AND l."_locale" = 'uz' WHERE n."published_at" > now() - interval '90 days' AND n."_status" = 'published' ORDER BY n."published_at" DESC LIMIT 400`),
    d.execute(sql`SELECT "id", "title", "excerpt", "place" FROM "org_materials" WHERE "id" <> ${m.id} AND "status" IN ('navbatda', 'korilmoqda', 'rejada') AND "title" IS NOT NULL LIMIT 200`),
  ])
  const oz = idOl((await materialTop(m.id))?.news)
  const ball = (t: unknown, e: unknown) => Math.max(oxshashlik(m.title!, String(t ?? '')), oxshashlik(`${m.title} ${m.excerpt ?? ''}`, `${t ?? ''} ${e ?? ''}`))
  return [
    ...n.rows.filter((x) => Number(x.id) !== oz).map((x) => ({ id: Number(x.id), title: String(x.title), org: String(x.org ?? 'Kengash'), foiz: ball(x.title, x.excerpt), href: `/uz/yangiliklar/${x.slug}` })),
    ...o.rows.map((x) => ({ id: Number(x.id), title: String(x.title), org: String(x.place), foiz: ball(x.title, x.excerpt), href: `/boshqaruv/materiallar/${x.id}` })),
  ]
    .filter((x) => x.foiz >= 0.45)
    .sort((a, b) => b.foiz - a.foiz)
    .slice(0, 4)
    .map((x) => ({ ...x, foiz: Math.round(x.foiz * 100) }))
}

/** Rasmni qayta yaratadi: joylashuv va qurilma ma’lumoti (EXIF) o‘chadi, zararli qo‘shimcha qolmaydi */
export async function rasmTayyorla(f: File): Promise<Buffer | null> {
  try {
    const im = sharp(Buffer.from(await f.arrayBuffer()), { limitInputPixels: 50_000_000, failOn: 'error' })
    const x = await im.metadata()
    if (!['jpeg', 'png', 'webp'].includes(x.format ?? '') || Math.min(x.width ?? 0, x.height ?? 0) < 400) return null
    return await im.rotate().resize({ width: 2000, height: 2000, fit: 'inside', withoutEnlargement: true }).webp({ quality: 86 }).toBuffer()
  } catch {
    return null
  }
}

/* ---------- Matbuot xizmati ---------- */

/** E’lon qilish va rad etish vakolati: administrator, matbuot xizmati rahbari yoki muddati tugamagan o‘rinbosar */
export const elonHuquqi = (u: Pick<User, 'role' | 'elonVakolat' | 'elonMuddat'> | null | undefined) => u?.role === 'admin' || (u?.role === 'muharrir' && !!u.elonVakolat && (!u.elonMuddat || new Date(u.elonMuddat).getTime() > Date.now()))

/** Muharrir materialni o‘ziga oladi. Boshqasi 30 daqiqa ichida ishlagan bo‘lsa — uning ismi qaytadi */
export async function band(id: number, user: Pick<User, 'id'>): Promise<{ ok: boolean; kim?: string }> {
  const r = await (await drizzle()).execute(sql`UPDATE "org_materials" SET "status" = 'korilmoqda', "reviewer_id" = ${user.id}, "review_at" = now() WHERE "id" = ${id} AND "status" IN ('navbatda', 'korilmoqda')
    AND ("reviewer_id" IS NULL OR "reviewer_id" = ${user.id} OR "review_at" < ${new Date(Date.now() - QULF).toISOString()}::timestamptz) RETURNING "id"`)
  if (r.rows.length) return { ok: true }
  const m = await materialTop(id)
  return { ok: false, kim: m?.reviewer && typeof m.reviewer === 'object' ? m.reviewer.name : undefined }
}

const kunlik = (s?: string | null) => (s ? new Date(s).toISOString() : new Date().toISOString())

/** Tekshiruvdagi rasmni ochiq kutubxonaga ko‘chiradi; avval ko‘chirilgan bo‘lsa, o‘sha ishlatiladi */
async function ochiqRasm(p: Rasm, zaxira: string): Promise<number> {
  const payload = await db()
  const r = await payload.findByID({ collection: 'org-photos', id: p.id, depth: 0, overrideAccess: true })
  const alt = p.alt.trim() || zaxira
  if (idOl(r.media) && (await payload.findByID({ collection: 'media', id: idOl(r.media)!, depth: 0, overrideAccess: true, disableErrors: true }))) {
    await payload.update({ collection: 'media', id: idOl(r.media)!, data: { alt }, locale: 'uz', overrideAccess: true })
    return idOl(r.media)!
  }
  const data = await readFile(path.join(RASM_PAPKA, path.basename(r.filename!)))
  const f = await payload.create({ collection: 'media', data: { alt }, locale: 'uz', file: { data, mimetype: 'image/webp', name: `tashkilot-${r.filename}`, size: data.length }, overrideAccess: true })
  await payload.update({ collection: 'org-photos', id: p.id, data: { media: f.id }, overrideAccess: true })
  return f.id
}

/** Saytning tegishli bo‘limida yaratadi yoki yangilaydi */
async function saytga(m: OrgMaterial): Promise<Partial<OrgMaterial>> {
  const payload = await db()
  const x = mazmunOl(m)
  const o = { locale: 'uz', overrideAccess: true } as const
  const tashkilot = { org: m.place, orgAuthor: x.authorName }
  const rasmlar: number[] = []
  for (const p of x.photos) rasmlar.push(await ochiqRasm(p, x.title))
  if (m.kind === 'albom') {
    const data = { title: x.title, date: kunlik(m.eventDate), type: (x.albumType || 'uchrashuv') as never, place: x.eventPlace, photos: rasmlar, ...tashkilot }
    const id = idOl(m.album)
    return { album: id ? (await payload.update({ collection: 'albums', id, data, ...o })).id : (await payload.create({ collection: 'albums', data, ...o })).id }
  }
  if (m.kind === 'video') {
    const data = { title: x.title, youtubeId: youtubeId(x.video)!, short: /\/shorts\//.test(x.video), date: kunlik(m.publishedAt), type: 'reportaj' as never, ...tashkilot }
    const id = idOl(m.videoDoc)
    return { videoDoc: id ? (await payload.update({ collection: 'videos', id, data, ...o })).id : (await payload.create({ collection: 'videos', data, ...o })).id }
  }
  const data = {
    title: x.title,
    category: (m.kind === 'maqola' ? 'maqola' : m.kind === 'tadbir' ? 'tadbir' : 'boshlangich') as never,
    kind: (m.kind === 'elon' ? 'elon' : m.kind === 'tadbir' ? 'tadbir' : 'yangilik') as never,
    image: rasmlar[0],
    imageCaption: x.photos[0]?.alt ?? '',
    excerpt: x.excerpt,
    content: maqola(x.body),
    gallery: rasmlar.slice(1, 25),
    eventDate: m.kind === 'tadbir' ? m.eventDate : null,
    eventPlace: m.kind === 'tadbir' ? x.eventPlace : null,
    onHome: !!m.onHome,
    tgSend: !!m.toChannel,
    ...tashkilot,
    _status: 'published' as const,
  }
  const id = idOl(m.news)
  if (id) return { news: (await payload.update({ collection: 'news', id, data, ...o })).id }
  return { news: (await payload.create({ collection: 'news', data: { ...data, publishedAt: new Date().toISOString(), slug: await boshSlug(payload, 'news', slugifyUz(x.title)) }, ...o })).id }
}

/** “E’lon qilish”: bir marta bajariladi, xato bo‘lsa avvalgi holatiga qaytadi */
export async function elonQil(id: number, kim: Kim, dan: Holat[] = ['navbatda', 'korilmoqda', 'rejada', 'olindi']): Promise<{ ok: boolean; message: string }> {
  const oldin = await materialTop(id)
  if (!oldin || !(await holatOt(id, dan, 'elon'))) return { ok: false, message: 'Material shu orada o‘zgargan. Sahifani yangilang.' }
  try {
    const payload = await db()
    const m = (await materialTop(id))!
    const havola = await saytga(m)
    await qulfdaYangila('org-materials', id, { ...havola, publishedAt: m.publishedAt ?? new Date().toISOString(), scheduledAt: null, decidedBy: kim.tomon === 'tizim' ? m.decidedBy : kim.ism })
    const n = (await materialTop(id))!
    await jurnal(id, kim, 'E’lon qildi')
    await tashkilotga(n, `Materialingiz e’lon qilindi: “${n.title}”.${n.quality ? `\nSifat bahosi: ${n.quality} / 100.` : ''}`)
    return { ok: true, message: 'E’lon qilindi va saytda ko‘rindi.' }
  } catch (e) {
    logError('material-elon', e)
    await holatOt(id, ['elon'], oldin.status as Holat).catch(() => null)
    return { ok: false, message: 'E’lon qilib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

let bogliq: Promise<{ jadval: string; ustun: string }[]> | null = null
/** Rasm saytning boshqa joyida ham ishlatilganmi (matbuot xizmati uni kutubxonadan boshqa yangilikka qo‘ygan bo‘lishi mumkin) */
async function rasmIshlatilgan(id: number): Promise<boolean> {
  const d = await drizzle()
  bogliq ??= d
    .execute(sql`SELECT c.conrelid::regclass::text jadval, a.attname ustun FROM pg_constraint c JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = c.conkey[1] WHERE c.contype = 'f' AND c.confrelid = 'public.media'::regclass`)
    .then((r) => r.rows.map((x) => ({ jadval: String(x.jadval).replace(/"/g, ''), ustun: String(x.ustun) })).filter((x) => /^[a-z0-9_]+$/.test(x.jadval) && /^[a-z0-9_]+$/.test(x.ustun) && !/^(_|media_)/.test(x.jadval) && x.jadval !== 'org_photos'))
  for (const x of await bogliq.catch((e) => ((bogliq = null), Promise.reject(e)))) if ((await d.execute(sql`SELECT 1 FROM ${sql.identifier(x.jadval)} WHERE ${sql.identifier(x.ustun)} = ${id} LIMIT 1`)).rows.length) return true
  return false
}
/**
 * Saytda turgan materialga tegishli bo‘lmagan ochiq nusxalarni o‘chiradi (maxfiy asl nusxa qoladi). Ro‘yxat har safar bazadagi
 * haqiqiy holatdan topiladi: o‘chirish uzilib qolsa, keyingi daqiqada taymer yakunlaydi. Qaytadi: hali ochiq qolganlari soni (saytning boshqa joyida ishlatilgan yoki o‘chmagan).
 */
export async function ochiqRasmSupur(faqat?: number[]): Promise<number> {
  const d = await drizzle()
  const payload = await db()
  const tanlov = faqat ? (faqat.length ? sql`AND p."id" IN (${sql.join(faqat.map((x) => sql`${x}`), sql`, `)})` : sql`AND false`) : sql``
  let qoldi = 0
  // raqam bo‘yicha oxirigacha yuriladi: boshqa joyda ishlatilayotgan rasmlar ko‘payib, navbatni to‘sib qo‘ymaydi
  for (let oxirgi = 0; ; ) {
    const r = await d.execute(sql`SELECT p."id", p."media_id" FROM "org_photos" p WHERE p."id" > ${oxirgi} AND p."media_id" IS NOT NULL ${tanlov} AND NOT EXISTS (
      SELECT 1 FROM "org_materials_photos" x JOIN "org_materials" m ON m."id" = x."_parent_id" WHERE x."photo_id" = p."id" AND m."status" = 'elon') ORDER BY p."id" LIMIT 100`)
    if (!r.rows.length) return qoldi
    for (const x of r.rows) {
      const id = Number(x.media_id)
      oxirgi = Number(x.id)
      try {
        if (await rasmIshlatilgan(id)) qoldi++
        // bog‘lanish (org_photos.media_id) faqat rasm haqiqatan o‘chgandan keyin baza tomonidan bo‘shatiladi
        else await payload.delete({ collection: 'media', id, overrideAccess: true })
      } catch (e) {
        qoldi++
        logError('material-rasm-ochirish', e)
      }
    }
  }
}
/** Saytdan olish: yangilik qoralamaga o‘tadi, albom va video o‘chiriladi (materialning o‘zi va tarixi qoladi) */
export async function saytdanOl(m: OrgMaterial, kim: Kim, sabab: string): Promise<{ ok: boolean; ochiq: number }> {
  if (!(await holatOt(m.id, ['elon'], 'olindi'))) return { ok: false, ochiq: 0 }
  let ochiq = 0
  const payload = await db()
  const o = { overrideAccess: true } as const
  try {
    const news = idOl(m.news)
    if (news) {
      await payload.update({ collection: 'news', id: news, data: { _status: 'draft' }, locale: 'uz', ...o })
      // qoralamadagi yangilik rasmni ushlab turmaydi; qayta e’londa rasm yana qo‘yiladi
      const d = await drizzle()
      await d.execute(sql`UPDATE "news" SET "image_id" = NULL WHERE "id" = ${news} AND "_status" = 'draft'`)
      await d.execute(sql`DELETE FROM "news_rels" WHERE "parent_id" = ${news} AND "path" = 'gallery'`)
    }
    if (idOl(m.album)) await payload.delete({ collection: 'albums', id: idOl(m.album)!, ...o })
    if (idOl(m.videoDoc)) await payload.delete({ collection: 'videos', id: idOl(m.videoDoc)!, ...o })
    await qulfdaYangila('org-materials', m.id, { album: null, videoDoc: null })
    // rasmning to‘g‘ridan to‘g‘ri havolasi ham yopiladi: rozilik qaytarib olingan bo‘lishi mumkin
    ochiq = await ochiqRasmSupur(mazmunOl(m).photos.map((p) => p.id))
  } catch (e) {
    // yarim yo‘lda to‘xtasa, “olingan” deb ko‘rinib qolmaydi: xodim qaytadan bosadi
    await holatOt(m.id, ['olindi'], 'elon').catch(() => null)
    throw e
  }
  await jurnal(m.id, kim, 'Saytdan oldi', sabab)
  await tashkilotga(m, `Materialingiz saytdan olindi: “${m.title}”.\nSababi: ${sabab}`)
  return { ok: true, ochiq }
}

/** Natija yetakchi va material muallifining Telegramiga boradi; tugma materialni kabinetda ochadi */
export async function tashkilotga(m: OrgMaterial, text: string): Promise<void> {
  if (!botYoqilgan()) return
  try {
    const y = await amaldagiYetakchi(m.place)
    const a = m.createdBy && typeof m.createdBy === 'object' ? m.createdBy : null
    const ids = new Set([y && yetakchiChati(y), a && a.place === m.place && a.muallif && !a.certRevokedAt ? idOl(a.tgChat) : null].filter((x): x is number => !!x))
    if (!ids.size) return
    const l = (await (await db()).find({ collection: 'tg-chats', where: { id: { in: [...ids] } }, limit: 5, depth: 0, pagination: false, overrideAccess: true })).docs
    for (const c of l) if (!c.blocked) await tg('sendMessage', { chat_id: c.chatId, text: text.slice(0, 3500), link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: [[kabinetTugmasi('Kabinetda ochish', `${SITE}/uz/yetakchi/materiallar/${m.id}`)]] } }).catch((e) => logError('material-xabar', e))
  } catch (e) {
    logError('material-xabar', e)
  }
}

/** Birinchi baho: kim qo‘ygani ham yoziladi. Baho o‘zgarsa, eski ikkinchi baho bekor bo‘ladi va qayta tekshiriladi */
export async function bahola(id: number, b: Baho, xodim: number): Promise<void> {
  await qulfdaYangila('org-materials', id, { scores: b, quality: bahoJami(b), scoredBy: xodim, quality2: null, quality2By: null })
}

/** Har daqiqada: vaqti kelgan materiallar e’lon qilinadi */
export async function rejadagilar(): Promise<void> {
  if (!(await materialYoqilgan())) return // bo‘lim yopiq: reja ochilgunicha kutadi
  const r = await (await drizzle()).execute(sql`SELECT "id" FROM "org_materials" WHERE "status" = 'rejada' AND "scheduled_at" <= now() ORDER BY "scheduled_at" LIMIT 10`)
  for (const x of r.rows) await elonQil(Number(x.id), { tomon: 'tizim', ism: 'Belgilangan vaqt' }, ['rejada'])
}

/** Har daqiqada, Telegram botga bog‘liq bo‘lmagan holda: rejadagi e’lonlar va keraksiz ochiq rasmlar */
export function materialTaymeri(): void {
  const g = globalThis as { __materialTaymer?: boolean }
  if (g.__materialTaymer) return
  g.__materialTaymer = true
  let ishda = false
  setInterval(async () => {
    if (ishda) return
    ishda = true
    await rejadagilar().catch((e) => logError('material-reja', e))
    await ochiqRasmSupur().catch((e) => logError('material-rasm-ochirish', e))
    await haftalikXabar().catch((e) => logError('reyting-xabar', e))
    ishda = false
  }, 60_000)
}
