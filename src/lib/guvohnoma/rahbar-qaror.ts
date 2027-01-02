import 'server-only'

import { sql } from '@payloadcms/db-postgres'

import { getPayloadClient } from '@/lib/boshqaruv/auth'
import { isId, str } from '@/lib/boshqaruv/guard'
import { qayd } from '@/lib/boshqaruv/jurnal'
import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { kabinetBer } from '@/lib/guvohnoma/kabinet'
import { lavozim, tasdiqTosigi, YETAKCHI_EMAS, YETAKCHI_KORADI } from '@/lib/guvohnoma/lavozim'
import { bugunSana, nuqtali, rahbarMuddati, sanaTogri, uzaytirishKuni } from '@/lib/guvohnoma/muddat'
import { yangiRahbarRaqam } from '@/lib/guvohnoma/raqam'
import { logError } from '@/lib/log-error'
import { yetakchiEmasXabari } from '@/lib/tgchat/faoliyat'
import { guruhdaBelgila } from '@/lib/tgchat/guruh-belgisi'
import { guvohnomaOchir, guvohnomaYubor, xabarBer } from '@/lib/tgchat/guvohnoma'
import { hozirSora } from '@/lib/tgchat/tugilgan-sana'
import { yoriqnomaBer } from '@/lib/tgchat/orin'
import { drizzle, type Tx } from '@/lib/tgchat/yozish'
import { koordinatorligi, koordinatormi, koordinatorQulfi } from '@/lib/yetakchi/bitta'
import { arizalarniOtkaz, tuzilmalarKutmoqda } from '@/lib/yetakchi/otkazish'
import type { Officer } from '@/payload-types'

import { azolikBer, type AzolikNatija } from './rahbar-azolik'
import { azolikMuddatiniMosla } from './saylangan'

/**
 * Yetakchi va koordinator arizasi bo‘yicha qaror. Panel (officer-actions.ts) va bot (tgchat/stol.ts) bitta shu koddan o‘tadi:
 * tekshiruvlar, tarix va guruhdagi belgi bir xil. Huquqni chaqiruvchi tekshiradi.
 */
type R = { ok: boolean; message: string }
export type Kim = { id: number; name: string }
/** Javobni kutdirmaydigan ishlar: panelda next/server `after`, botda oddiy fon */
export type Fon = (f: () => Promise<unknown>) => void

// o‘rin kaliti: “Menejment”, “menejment  fakulteti” va “Menejment fakulteti” bitta o‘rin (tinish belgisi va bo‘shliq hisobga olinmaydi)
const kalit = (t: 'a' | 'b') => sql.raw(`regexp_replace(replace(lower(coalesce(${t}."unit", '')), 'fakulteti', ''), '[^[:alnum:]]', '', 'g')`)

/** OTTdagi boshqa amaldagi yetakchi (arizachining o‘zi yangi muddatga ariza bergan bo‘lsa, tugayotgan guvohnomasi to‘siq emas). Koordinatorlar soni cheklanmaydi. Tranzaksiya ichida chaqiriladi. */
export async function orinBand(tx: Tx, id: number): Promise<string | null> {
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext('officers:' || "place")) FROM "officers" WHERE "id" = ${id}`)
  const r = await tx.execute(sql`SELECT b."name", b."cert_no" FROM "officers" a JOIN "officers" b
    ON b."id" <> a."id" AND b."place" = a."place" AND b."post" = a."post" AND ${kalit('b')} = ${kalit('a')}
    WHERE a."id" = ${id} AND a."post" = 'yetakchi' AND b."status" = 'qabul' AND b."cert_revoked_at" IS NULL AND (b."cert_valid_until" IS NULL OR b."cert_valid_until" >= ${bugunSana()})
      AND NOT (a."cert_no" IS NULL AND b."tg_chat_id" IS NOT DISTINCT FROM a."tg_chat_id" AND a."tg_chat_id" IS NOT NULL AND COALESCE(b."cert_valid_until", '9') <= ${uzaytirishKuni()}) LIMIT 1`)
  const b = r.rows[0]
  return b ? [b.name, b.cert_no].filter(Boolean).join(', ') : null
}

/** Arizachining shu turdagi amaldagi guvohnomalari: yetakchiniki alohida, koordinatorlikning hamma turi birga */
async function ozAmaldagilari(a: Officer): Promise<Officer[]> {
  const r = await (await getPayloadClient()).find({ collection: 'officers', where: { and: [{ id: { not_equals: a.id } }, { tgChat: { equals: a.tgChat } }, { post: koordinatormi(a.post) ? { in: [...YETAKCHI_KORADI] } : { equals: a.post } }, { status: { equals: 'qabul' } }, { certNo: { exists: true } }] }, sort: '-certValidUntil', limit: 20, depth: 0, pagination: false, overrideAccess: true })
  return r.docs.filter((o) => guvohnomaHolati(o, bugunSana()) === 'haqiqiy')
}

/** A’zolik guvohnomasisiz yetakchi yoki koordinator guvohnomasi berilmaydi */
const AZOLIK_TOSIGI: Partial<Record<AzolikNatija, string>> = {
  malumotsiz: 'Arizachi tug‘ilgan sanasi va joyini hali kiritmagan, shu sababli a’zolik guvohnomasi yo‘q. Bu ma’lumot undan botda so‘raldi. To‘ldirgach, guvohnoma berasiz.',
  tekshir: 'Arizachining a’zolik arizasi tekshiruvda. Avval “A’zolik arizalari” bo‘limida uni ko‘rib chiqing, keyin bu guvohnomani bering.',
  ogohlantirish: 'Arizachi botni bloklagani uchun avvalgi a’zolik guvohnomasi bekor qilingan. Yangisini olish uchun botda rozilik berishi kerak: undan so‘raldi.',
  blok: 'Arizachi botni bloklagan, shu sababli a’zolik guvohnomasi berilmaydi. Istisno qilish uchun uning avvalgi a’zolik guvohnomasini tiklang.',
  band: 'Bu Telegram hisobi bilan boshqa shaxsga a’zolik guvohnomasi berilgan. Arizachi o‘z Telegram hisobi orqali qayta ariza berishi kerak.',
}

/** Arizani tasdiqlash: raqam beriladi, guvohnoma ochiladi va Telegramga yuboriladi */
export async function tasdiqlaYadro(kim: Kim, fon: Fon, id: number, sanaIn: string, muddatIn: string, korilgan: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const [sana, muddat, bugun] = [str(sanaIn, 10), str(muddatIn, 10), bugunSana()]
  if (!sanaTogri(sana) || sana > bugun) return { ok: false, message: 'Saylangan sanani to‘g‘ri kiriting.' }
  if (!sanaTogri(muddat) || muddat <= bugun) return { ok: false, message: 'Amal qilish muddati bugungi kundan keyin bo‘lishi kerak.' }
  const payload = await getPayloadClient()
  const db = await drizzle()
  const a = await payload.findByID({ collection: 'officers', id, depth: 0, overrideAccess: true, disableErrors: true })
  if (a && muddat > rahbarMuddati(a.post, sana, bugun)) return { ok: false, message: 'Amal qilish muddati joriy 2,5 yillik muddatdan oshmaydi.' }
  const tosiq = a && !a.certNo ? tasdiqTosigi(a) : null
  if (tosiq) return { ok: false, message: tosiq }
  const amaldagilari = typeof a?.tgChat === 'number' && !a.certNo ? await ozAmaldagilari(a) : []
  // muddati 30 kun ichida tugaydigani yangisiga almashtiriladi, uzoqroq muddatlisi esa to‘siq bo‘ladi
  const eski = amaldagilari.find((o) => (o.certValidUntil ?? '9') <= uzaytirishKuni()) ?? null
  if (eski && muddat <= eski.certValidUntil!) return { ok: false, message: `Arizachining amaldagi guvohnomasi ham ${nuqtali(eski.certValidUntil)} sanasigacha: ${eski.certNo}. Yangi saylov sanasini kiriting, shunda muddat uzayadi.` }
  if (typeof a?.tgChat === 'number' && !koordinatormi(a.post)) {
    const bor = (await payload.find({ collection: 'officers', where: { and: [{ id: { not_equals: id } }, { tgChat: { equals: a.tgChat } }, { post: { equals: a.post } }, { status: { equals: 'qabul' } }] }, limit: 20, depth: 0, pagination: false, overrideAccess: true })).docs.find((o) => o.certNo && o.id !== eski?.id && guvohnomaHolati(o, bugun) === 'haqiqiy')
    if (bor) return { ok: false, message: `Bu odamda shu faoliyat turi bo‘yicha amaldagi guvohnoma bor: ${bor.certNo}. Avval uni bekor qiling yoki bu arizani rad eting.` }
  }
  // yetakchi va koordinatorning guvohnomasi suratli bo‘ladi
  if (a && !a.certNo && !a.photo) {
    if (typeof a.tgChat === 'number') fon(() => hozirSora(a.tgChat as number))
    return { ok: false, message: 'Arizada surat yo‘q. Yetakchi va koordinatorlarga faqat suratli guvohnoma beriladi: arizachi suratini yuklagach, tasdiqlaysiz.' }
  }
  // har bir yetakchi va koordinator avval Ittifoq a’zosi bo‘ladi
  const azolik = a && typeof a.tgChat === 'number' && !a.certNo ? await azolikBer(id).catch((e) => (logError('rahbar-azolik', e), null)) : 'bor'
  if (azolik === null) return { ok: false, message: 'A’zolik guvohnomasini berib bo‘lmadi. Qayta urinib ko‘ring.' }
  if (AZOLIK_TOSIGI[azolik]) {
    if (azolik === 'malumotsiz' || azolik === 'ogohlantirish') fon(() => hozirSora(a!.tgChat as number))
    return { ok: false, message: AZOLIK_TOSIGI[azolik] }
  }
  // bitta amal bilan band qilinadi: tugma ikki marta bosilsa ham bitta raqam beriladi
  // va bitta OTTda ikki yetakchi bo‘lib qolmaydi: OTT bo‘yicha navbat (qulf) bilan tekshiriladi
  const natija = await db.transaction(async (tx) => {
    const band = await orinBand(tx, id)
    if (band) return { kim: band, bor: null, rows: [] }
    if (a && koordinatormi(a.post)) {
      const chat = typeof a.tgChat === 'number' ? a.tgChat : null
      await koordinatorQulfi(tx)
      const bor = await koordinatorligi({ chat, phone: a.phone, bundan: id }, 'amalda', { tx, kun: uzaytirishKuni() })
      if (bor) return { kim: null, bor, rows: [] }
    }
    const b = await tx.execute(sql`UPDATE "officers" o SET "status" = 'qabul', "updated_at" = now() FROM (SELECT "id", "status" FROM "officers" WHERE "id" = ${id} FOR UPDATE) e
    WHERE o."id" = e."id" AND e."status" <> 'qabul' AND o."cert_no" IS NULL AND COALESCE(o."unit", '') = ${String(korilgan)}
      AND (o."post" NOT IN ('fakultet', 'yonalish', 'fakyonalish') OR o."leader_review" = 'ha') RETURNING e."status"`)
    return { kim: null, bor: null, rows: b.rows }
  })
  if (natija.kim) return { ok: false, message: `Bu OTTda amaldagi yetakchi bor: ${natija.kim}. Avval uning guvohnomasini bekor qiling.` }
  if (natija.bor) return { ok: false, message: `Bu odam allaqachon koordinator: ${[natija.bor.certNo, natija.bor.unit].filter(Boolean).join(', ')}. Bir vaqtda bitta koordinatorlik mumkin. Ma’lumoti o‘zgargan bo‘lsa, o‘sha guvohnoma tahrirlanadi, bu ariza rad etiladi.` }
  const band = natija
  if (!band.rows.length) return { ok: false, message: 'Guvohnoma allaqachon berilgan yoki koordinator yo‘nalishini shu orada to‘ldirgan. Sahifani yangilab, qayta ko‘ring.' }
  try {
    // material tayyorlash huquqini yetakchi beradi: u faqat shu OTT ichida saqlanadi va hozirgi holati olinadi (yetakchi uni hozirgina qaytarib olgan bo‘lishi mumkin)
    const oldin = eski && eski.place === a!.place ? await payload.findByID({ collection: 'officers', id: eski.id, depth: 0, overrideAccess: true, disableErrors: true }) : null
    const o = await payload.update({
      collection: 'officers',
      id,
      data: { appointedAt: sana, certNo: await yangiRahbarRaqam(payload, a!.post, Number(bugun.slice(0, 4))), certIssuedAt: bugun, certValidUntil: muddat, certRevokedAt: null, ...(oldin ? { muallif: oldin.muallif, pagePhoto: oldin.pagePhoto } : {}) },
      depth: 0,
      overrideAccess: true,
    })
    // yangi muddatga berildi: tugayotgan guvohnoma yopiladi, bitta odamda ikkita amaldagi raqam qolmaydi
    const almashdi = eski && (await db.execute(sql`UPDATE "officers" SET "cert_revoked_at" = now(), "updated_at" = now() WHERE "id" = ${eski.id} AND "cert_revoked_at" IS NULL RETURNING "id"`)).rows.length > 0
    if (almashdi) await qayd('officers', eski.id, 'Yangi muddatdagi guvohnomaga almashtirildi', o.certNo ?? undefined, kim)
    await azolikMuddatiniMosla(o.tgChat)
    fon(async () => {
      // 30 yoshdan oshgan rahbar: a’zoligi saylangani tasdiqlangandan keyin beriladi (Ustavning 4.3-bandi)
      if (azolik === 'yosh') await azolikBer(id).catch((e) => logError('rahbar-azolik', e))
      if (almashdi) await guvohnomaOchir(o.tgChat as number, eski.certNo!, 'yangilandi').catch((e) => logError('yetakchi-tasdiq', e))
      await guvohnomaYubor(id, `Arizangiz tasdiqlandi. ${lavozim(o.post).bosh} tayyor.`, 'rahbar')
      // yetakchiga kabinet logini va paroli o‘zi yaratiladi va faqat uning Telegramiga boradi
      if (o.post === 'yetakchi' && typeof o.tgChat === 'number') {
        await kabinetBer(id).catch((e) => logError('kabinet-parol', e))
        await yoriqnomaBer(id, o.tgChat).catch((e) => logError('yoriqnoma', e))
      }
      // undan oldin berilgan koordinatorlik arizalari ham uning kabinetiga tushadi
      if (o.post === 'yetakchi') await arizalarniOtkaz().catch((e) => logError('ariza-otkazish', e))
      if (o.post === 'yetakchi' && typeof o.tgChat === 'number') await tuzilmalarKutmoqda(o.place, o.tgChat).catch((e) => logError('tuzilma-kutmoqda', e))
    })
    await qayd('officers', id, 'Tasdiqlandi, guvohnoma berildi', o.certNo ?? undefined, kim)
    fon(() => guruhdaBelgila([`rahbar:${id}`, `rahbar:${id}:javob`], `Tasdiqlandi, guvohnoma berildi: ${o.certNo}`, undefined, kim.name))
    return { ok: true, message: `Guvohnoma berildi: ${o.certNo}${almashdi ? `. Avvalgisi yopildi: ${eski.certNo}` : ''}` }
  } catch (e) {
    logError('yetakchi-tasdiq', e)
    await db.execute(sql`UPDATE "officers" SET "status" = ${band.rows[0].status}::"enum_officers_status" WHERE "id" = ${id} AND "cert_no" IS NULL`).catch(() => {})
    return { ok: false, message: 'Guvohnomani berib bo‘lmadi. Qayta urinib ko‘ring.' }
  }
}

/** Arizani sababi bilan rad etish (guvohnoma berilgunga qadar). Berilgan guvohnoma bekor qilinadi. */
export async function radYadro(kim: Kim, fon: Fon, id: number, sababIn: string): Promise<R> {
  if (!isId(id)) return { ok: false, message: 'Noto‘g‘ri so‘rov.' }
  const sabab = str(sababIn, 200).replace(/\s+/g, ' ').trim()
  if (sabab.length < 5) return { ok: false, message: 'Rad etish sababini yozing: u arizachiga yuboriladi.' }
  // bitta amal: shu payt guvohnoma berilgan bo‘lsa, ariza rad etilmaydi
  const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "status" = 'rad', "updated_at" = now() WHERE "id" = ${id} AND "status" IN ('yangi', 'tavsiya') AND "cert_no" IS NULL RETURNING "post", "tg_chat_id"`)
  const o = r.rows[0] as { post: string; tg_chat_id: number | null } | undefined
  if (!o) return { ok: false, message: 'Bu ariza allaqachon ko‘rib chiqilgan.' }
  await qayd('officers', id, 'Ariza rad etildi', sabab, kim)
  fon(() => guruhdaBelgila([`rahbar:${id}`, `rahbar:${id}:javob`], 'Rad etildi', undefined, kim.name))
  const suhbat = o.tg_chat_id
  if (suhbat && sabab === YETAKCHI_EMAS && o.post === 'yetakchi') {
    fon(() => yetakchiEmasXabari(id))
    return { ok: true, message: 'Ariza rad etildi, arizachiga faoliyat turini tanlash yuborildi' }
  }
  if (suhbat) fon(() => xabarBer(suhbat, `${lavozim(o.post).t} guvohnomasi uchun arizangiz rad etildi.\nSababi: ${sabab.replace(/\.$/, '')}.\n\nKamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.`))
  return { ok: true, message: 'Ariza rad etildi' }
}
