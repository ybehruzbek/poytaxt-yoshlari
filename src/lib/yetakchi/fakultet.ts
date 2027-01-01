import 'server-only'

import { sql } from '@payloadcms/db-postgres'
import { revalidatePath } from 'next/cache'

import { fakultetGuruhlari, fakultetNomi } from '@/lib/guvohnoma/kengash-nomi'
import { FAKULTET_MAX, fakultetTogri } from '@/lib/guvohnoma/lavozim'
import { bugunSana } from '@/lib/guvohnoma/muddat'
import { nomKaliti } from '@/lib/guvohnoma/nom-mos'
import { db, drizzle } from '@/lib/tgchat/yozish'
import type { Officer } from '@/payload-types'

import { ozgarishXabari } from './orin'
import { jurnal, koordinatorTop } from './sorov'
import { birlik, koordinatorTuzat } from './tuzatish'

/** Tayyor ro‘yxat: shu OTTda guvohnomasi berilgan koordinatorlarning fakultetlari. Yangi nom yetakchi va Kengash tasdig‘idan keyin qo‘shiladi */
export async function tayyorFakultetlar(place: string): Promise<string[]> {
  const r = await (await drizzle()).execute(sql`SELECT "faculty" FROM "officers" WHERE "place" = ${place} AND "post"::text IN ('fakultet', 'fakyonalish') AND COALESCE("faculty", '') <> '' AND "status" = 'qabul' AND "cert_no" IS NOT NULL
    AND "cert_revoked_at" IS NULL AND ("cert_valid_until" IS NULL OR "cert_valid_until" >= ${bugunSana()})`)
  return fakultetGuruhlari(r.rows as { faculty: string }[]).map((x) => x.nom)
}

export type FakultetSoni = { nom: string; soni: number }
/** Yetakchining kabinetida: tashkilotdagi fakultetlar va har birida nechta koordinator yoki ariza borligi */
export async function fakultetlarim(place: string): Promise<FakultetSoni[]> {
  const r = await (await db()).find({ collection: 'officers', where: { and: [{ place: { equals: place } }, { status: { in: ['yangi', 'tavsiya', 'qabul'] } }, { certRevokedAt: { exists: false } }, { post: { in: ['fakultet', 'fakyonalish'] } }, { faculty: { exists: true } }] }, limit: 1000, depth: 0, pagination: false, overrideAccess: true })
  return fakultetGuruhlari(r.docs).map((x) => ({ nom: x.nom, soni: x.azolar.length }))
}

/** Fakultet nomi bir marta tuzatiladi va undagi hamma koordinator va arizada o‘zgaradi; guvohnomasi borlarga yangisi yuboriladi. Bor nom yozilsa, ikki guruh birlashadi */
export async function fakultetNomla(y: Officer, eski: string, yangiIn: string, fon: (f: () => Promise<unknown>) => void): Promise<{ ok: boolean; message: string }> {
  const yangi = fakultetNomi(yangiIn)
  if (!fakultetTogri(yangi)) return { ok: false, message: `Fakultet nomini lotin yozuvida, nuqta va havolasiz kiriting (${FAKULTET_MAX} belgigacha).` }
  const payload = await db()
  const l = (await payload.find({ collection: 'officers', where: { and: [{ place: { equals: y.place } }, { status: { in: ['yangi', 'tavsiya', 'qabul'] } }, { certRevokedAt: { exists: false } }, { post: { in: ['fakultet', 'fakyonalish'] } }] }, limit: 1000, depth: 0, pagination: false, overrideAccess: true })).docs
    .filter((o) => o.faculty && nomKaliti(o.faculty) === nomKaliti(eski) && o.faculty !== yangi)
  if (!l.length) return { ok: false, message: 'Hech narsa o‘zgarmadi.' }
  let guv = 0
  let ariza = 0
  let qoldi = 0
  for (const o of l) {
    const yozuv = [{ k: 'faculty', t: 'Fakulteti', eski: o.faculty ?? '', yangi }]
    if (!o.certNo) {
      const r = await (await drizzle()).execute(sql`UPDATE "officers" SET "faculty" = ${yangi}, "unit" = ${birlik({ ...o, faculty: yangi })}, "updated_at" = now() WHERE "id" = ${o.id} AND "place" = ${y.place} AND "cert_no" IS NULL AND "updated_at" = ${o.updatedAt}::timestamptz RETURNING "id"`)
      if (r.rows.length) {
        ariza++
        await jurnal(y, o, 'koordinator', yozuv)
        fon(() => ozgarishXabari(y, o, yozuv, false, ''))
      } else qoldi++
      continue
    }
    const k = await koordinatorTop(y, o.id)
    const r = k ? await koordinatorTuzat(k, { faculty: yangi }) : null
    if (!k || !r?.ok) {
      qoldi++
      continue
    }
    guv++
    await jurnal(y, k, 'koordinator', yozuv)
    fon(() => ozgarishXabari(y, k, yozuv, true, r.raqam))
  }
  revalidatePath('/(frontend)/[locale]/biz-haqimizda/boshlangich-tashkilotlar/oliy-talim/[slug]/yoshlar-kengashi', 'page')
  return { ok: guv + ariza > 0, message: `“${yangi}”: ${guv} ta guvohnoma va ${ariza} ta ariza yangilandi.${guv ? ' Yangi guvohnomalar egalarining Telegramiga yuboriladi.' : ''}${qoldi ? ` ${qoldi} tasi shu orada o‘zgargan, sahifani yangilab qayta urinib ko‘ring.` : ''}` }
}
