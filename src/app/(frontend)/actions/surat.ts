'use server'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { after } from 'next/server'
import { getPayload } from 'payload'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { tokenBoyicha } from '@/lib/guvohnoma/hujjat'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { navbatda, suratNavbatiTola } from '@/lib/guvohnoma/navbat'
import { amaldagiYetakchi } from '@/lib/guvohnoma/rahbar'
import { yangiKod } from '@/lib/guvohnoma/raqam'
import { SURAT_MAX, suratTasdiqXatosi, suratTayyorla } from '@/lib/guvohnoma/surat'
import { cheklovXatosi, suratOchir } from '@/lib/guvohnoma/surat-cheklov'
import { oxshashSuratlar, suratIzi } from '@/lib/guvohnoma/surat-izi'
import { birmaBir } from '@/lib/guvohnoma/takror'
import { yangiEgasi } from '@/lib/kabinet/sessiya'
import { logError } from '@/lib/log-error'
import { clientIp, rateLimited } from '@/lib/rate-limit'
import { botYoqilgan } from '@/lib/tgchat/api'
import { tasdiqlangan } from '@/lib/tgchat/tasdiq'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { drizzle } from '@/lib/tgchat/yozish'
import config from '@/payload.config'
import type { Officer } from '@/payload-types'

const ALMASHDI = 'Koordinator suratini o‘zi almashtirdi'
const KENGASH = '/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi'

/** Shu surat boshqa odamning amaldagi guvohnomasida (a’zo, koordinator yoki volontyor) turibdimi. Telegrami ulanmagan a’zo uchun hammasi birovniki */
const birovniki = async (suratlar: number[], chat: number | null) =>
  (
    await (await drizzle()).execute(sql`WITH s AS (SELECT json_array_elements_text(${JSON.stringify(suratlar)}::json)::int AS id)
    SELECT 1 FROM "memberships" WHERE ${chat}::int IS NOT NULL AND "photo_id" IN (SELECT id FROM s) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL
    UNION ALL SELECT 1 FROM "officers" WHERE ("photo_id" IN (SELECT id FROM s) OR "page_photo_id" IN (SELECT id FROM s)) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL
    UNION ALL SELECT 1 FROM "volunteers" WHERE "photo_id" IN (SELECT id FROM s) AND ("tg_chat_id" IS DISTINCT FROM ${chat}::int OR ${chat}::int IS NULL) AND "cert_no" IS NOT NULL AND "cert_revoked_at" IS NULL LIMIT 1`)
  ).rows.length > 0

/** Koordinatorning ikki avvalgi surati saqlanadi: birinchisi (Kengash tasdiqlagani) va oxirgisi. Oradagilari, boshqa joyda ishlatilmasa, o‘chiriladi */
async function eskilariniOchir(id: number, qolsin: number | null): Promise<void> {
  const r = await (await drizzle()).execute(sql`SELECT p."id" FROM "membership_photos" p WHERE p."id" <> ${qolsin ?? 0}
    AND p."id" IN (SELECT substring("izoh" from '№ ([0-9]+)$')::int FROM "xodim_jurnali" WHERE "tur" = 'officers' AND "yozuv" = ${id} AND "amal" = ${ALMASHDI} AND "izoh" IS NOT NULL ORDER BY "id" OFFSET 1)
    AND NOT EXISTS (SELECT 1 FROM "officers" WHERE "photo_id" = p."id" OR "page_photo_id" = p."id") AND NOT EXISTS (SELECT 1 FROM "memberships" WHERE "photo_id" = p."id")
    AND NOT EXISTS (SELECT 1 FROM "volunteers" WHERE "photo_id" = p."id") AND NOT EXISTS (SELECT 1 FROM "leader_requests" WHERE "photo_id" = p."id")`)
  const payload = await getPayload({ config })
  for (const x of r.rows) await payload.delete({ collection: 'membership-photos', id: Number(x.id), overrideAccess: true })
}

/** Koordinator suratini o‘zi almashtirdi: yangi guvohnoma o‘ziga, xabar yetakchisiga boradi — surat yoshlar kengashi sahifasida ham ko‘rinadi */
async function koordinatorga(o: Officer): Promise<void> {
  if (typeof o.tgChat === 'number') {
    await guvohnomaOchir(o.tgChat, o.certNo!, 'yangilandi')
    await guvohnomaYubor(o.id, 'Suratingiz qabul qilindi. Yangilangan guvohnomangizni yuboramiz, raqami o‘zgarmadi.', 'rahbar')
  }
  const y = await amaldagiYetakchi(o.place)
  if (typeof y?.tgChat === 'number')
    await xabarBer(y.tgChat, `Koordinatoringiz ${o.name} (${o.certNo}) guvohnomasidagi suratini o‘zi almashtirdi.\n\nSurat mos kelmasa, kabinetingizdagi “Koordinatorlar” bo‘limida “Tahrirlash” tugmasini bosib, uni almashtirishingiz mumkin.`)
}

/** Guvohnomaga surat qo‘shish yoki uni almashtirish: a’zo, koordinator va volontyorning shaxsiy sahifasidan. Yetakchi suratini o‘z kabinetida almashtiradi */
export async function suratQoshish(token: string, fd: FormData): Promise<{ ok: boolean; message: string; tasdiq?: boolean }> {
  const f = fd.get('photo')
  if (typeof token !== 'string' || !(f instanceof File) || !f.size) return { ok: false, message: 'Suratingizni yuklang.' }
  if (f.size > SURAT_MAX) return { ok: false, message: 'Surat hajmi 8 MB dan oshmasin.' }
  const belgi = suratTasdiqXatosi(fd)
  if (belgi) return { ok: false, message: belgi }
  if (rateLimited(clientIp(await headers()), 'kalit')) return { ok: false, message: 'Urinishlar soni belgilangan chegaradan oshdi. Iltimos, birozdan keyin qayta yuboring.' }
  if (suratNavbatiTola()) return { ok: false, message: 'Hozir arizalar soni ko‘p. Iltimos, bir daqiqadan keyin qayta yuboring.' }
  const h = await tokenBoyicha(token)
  const koord = h?.tur === 'rahbar' && h.m.status === 'qabul' && !!h.m.certNo && YETAKCHI_KORADI.includes(h.m.post)
  if (!h || (h.tur === 'rahbar' && !koord) || !h.m.certNo || guvohnomaHolati(h.m, bugunSana()) !== 'haqiqiy') return { ok: false, message: 'Guvohnoma topilmadi yoki amal qilmaydi.' }
  const eski = typeof h.m.photo === 'number' ? h.m.photo : null
  // surat faqat guvohnoma bog‘langan Telegram hisobi tasdiqlangach qo‘yiladi yoki almashadi: havolani bilgan begona uni o‘zgartira olmasin
  let tg: Awaited<ReturnType<typeof tasdiqlangan>> = null
  if (h.tur !== 'azo' || eski || typeof h.m.tgChat === 'number') {
    if (typeof h.m.tgChat !== 'number' || !botYoqilgan()) return { ok: false, message: 'Guvohnomangizga Telegram hisobi bog‘lanmagan. Suratni almashtirish uchun Kengashga murojaat qiling.' }
    // shaxsiy kabinetga hozirgina kirgan egasi Telegramni qayta tasdiqlamaydi
    const oz = await yangiEgasi(h.m.tgChat)
    tg = oz ? { chat: oz, ishlat: async () => true, qaytar: async () => null } : await tasdiqlangan(String(fd.get('tgToken') ?? '')).catch(() => null)
    if (!tg || tg.chat.id !== h.m.tgChat) return { ok: false, message: 'Guvohnomangiz bog‘langan Telegram hisobini tasdiqlang.', tasdiq: true }
  }
  const s = await navbatda(async () => {
    const t = await suratTayyorla(f)
    return 'xato' in t ? t : { ...t, iz: await suratIzi(t.surat, Buffer.from(await f.arrayBuffer())) }
  }, 'surat')
  if ('xato' in s) return { ok: false, message: s.xato }
  const payload = await getPayload({ config })
  // qidirish va saqlash navbat bilan: bir vaqtda yuborilgan ikki surat bir-birini ko‘rmay qolmasin
  const xato = await birmaBir(async (): Promise<{ ok: false; message: string } | null> => {
    const chek = tg && (await cheklovXatosi(tg.chat.id, s.iz, koord))
    if (chek) return { ok: false, message: chek }
    // boshqa a’zoning surati qo‘yilmaydi (arizadagi qoida bilan bir xil)
    const oxshash = await oxshashSuratlar(payload, s.iz)
    const begona = oxshash.length && h.tur === 'azo' ? await payload.count({ collection: 'memberships', where: { and: [{ photo: { in: oxshash } }, { id: { not_equals: h.m.id } }, { certNo: { exists: true } }, { certRevokedAt: { exists: false } }] }, overrideAccess: true }) : null
    if (begona?.totalDocs || (oxshash.length && (await birovniki(oxshash, tg?.chat.id ?? null)))) return { ok: false, message: 'Bu suratni qo‘yib bo‘lmaydi. O‘zingizning boshqa suratingizni yuklang yoki Kengashga murojaat qiling.' }
    if (tg && !(await tg.ishlat().catch(() => false))) return { ok: false, message: 'Bu tasdiq ishlatilgan. Telegram hisobingizni qayta tasdiqlang.' }
    let suratId: number | undefined
    try {
      const p = await payload.create({ collection: 'membership-photos', data: { iz: s.iz }, file: { data: s.surat, mimetype: 'image/jpeg', name: `${yangiKod().toLowerCase()}.jpg`, size: s.surat.length }, overrideAccess: true })
      suratId = p.id
      // bitta amal: ikki marta yuborilsa, faqat birinchi surat qo‘yiladi
      const r = await (await drizzle()).execute(sql`UPDATE ${{ azo: sql`"memberships"`, rahbar: sql`"officers"`, volontyor: sql`"volunteers"` }[h.tur]} SET "photo_id" = ${suratId}, "updated_at" = now() WHERE "id" = ${h.m.id} AND "cert_token" = ${token} AND "cert_revoked_at" IS NULL AND "photo_id" IS NOT DISTINCT FROM ${eski}::integer RETURNING "id"`)
      if (!r.rows.length) throw new Error('surat shu payt boshqasiga almashgan')
      // koordinatorning avvalgi surati saqlanadi, raqami jurnalda: Kengash uni tekshirib, qaytara oladi
      if (eski && !koord) await suratOchir(payload, eski).catch((e) => logError('surat', e))
    } catch (e) {
      logError('surat', e)
      if (suratId) await payload.delete({ collection: 'membership-photos', id: suratId, overrideAccess: true }).catch(() => {})
      return { ok: false, message: 'Suratni saqlab bo‘lmadi. Iltimos, keyinroq qayta urinib ko‘ring.' }
    }
    return null
  })
  if (xato) return xato
  if (h.tur === 'rahbar') {
    const o = h.m
    await payload.create({ collection: 'xodim-jurnali', data: { tur: 'officers', yozuv: o.id, amal: ALMASHDI, ...(eski && { izoh: `Avvalgi surat № ${eski}` }), kim: o.name }, overrideAccess: true }).catch((e) => logError('surat', e))
    await eskilariniOchir(o.id, eski).catch((e) => logError('surat', e))
    revalidatePath(KENGASH, 'page')
    after(() => koordinatorga(o).catch((e) => logError('surat', e)))
    return { ok: true, message: 'Suratingiz qabul qilindi.' }
  }
  const { id } = h.m
  const { tur } = h
  after(() => guvohnomaYubor(id, 'Suratingiz qabul qilindi. Yangilangan guvohnomangizni yuboramiz, raqami o‘zgarmadi.', tur))
  return { ok: true, message: 'Suratingiz qabul qilindi.' }
}
