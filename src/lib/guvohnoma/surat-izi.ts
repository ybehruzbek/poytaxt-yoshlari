import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import { sql } from '@payloadcms/db-postgres'
import type { Payload } from 'payload'
import sharp from 'sharp'

import { drizzle } from '@/lib/tgchat/yozish'

import { BIR_XIL, IZ_BOYI, IZ_ENI, izFarqi, type Qisqa, qisqaIz, yaqinMi } from './surat-farqi'

/** Suratning kichik kulrang nusxasi (24×32): bitta rasm qayta yuklansa yoki siqilsa ham deyarli o‘zgarmaydi. Yuzni tanimaydi, faqat o‘sha rasmni topadi */
const nusxa = async (b: Buffer) => (await sharp(b, { limitInputPixels: 50_000_000 }).rotate().flatten({ background: '#fff' }).greyscale().resize(IZ_ENI, IZ_BOYI, { fit: 'fill' }).raw().toBuffer()).toString('base64')
/** Qirqilgan va yuklangan asl surat izi: qirqish har safar bir oz farq qilishi mumkin, asl kadr esa bir xil qoladi */
export const suratIzi = async (qirqilgan: Buffer, asl?: Buffer) => [await nusxa(qirqilgan), ...(asl ? [await nusxa(asl)] : [])].join('.')

const och = (s: string) => s.split('.').map((x) => Buffer.from(x, 'base64'))
/** Surat izlari xotirada turadi (biri 1,5 KB) va har safar faqat yangilari o‘qiladi: a’zolar ko‘paygani bilan ariza sekinlashmaydi */
type Iz = { iz: Buffer; q: Qisqa | null }
const izlar = new Map<number, Iz[]>()
let oxirgi = 0
const BOLAK = 2000
async function izlarniOl(): Promise<void> {
  // oxirgi 500 tasi qayta ko‘riladi: iz suratdan keyinroq yozilgan yoki tranzaksiya kech tugagan bo‘lishi mumkin
  // bo‘lib-bo‘lib o‘qiladi: server qayta ishga tushganda hammasi birdaniga xotiraga olinmaydi
  for (let dan = Math.max(0, oxirgi - 500); ; ) {
    const r = await (await drizzle()).execute(sql`SELECT "id", "iz" FROM "membership_photos" WHERE "id" > ${dan} AND "iz" IS NOT NULL ORDER BY "id" LIMIT ${BOLAK}`)
    for (const x of r.rows) {
      const id = Number(x.id)
      if (!izlar.has(id)) izlar.set(id, och(String(x.iz)).map((iz) => ({ iz, q: qisqaIz(iz) })))
      dan = Math.max(dan, id)
    }
    oxirgi = Math.max(oxirgi, dan)
    if (r.rows.length < BOLAK) return
  }
}

/** Shu surat bilan avval guvohnoma olgan a’zolar suratlari. Izi hali hisoblanmagan eski suratlar shu yerda (bir safarda 100 tagacha) to‘ldiriladi */
export async function oxshashSuratlar(payload: Payload, iz: string, ozi?: number): Promise<number[]> {
  const o = { collection: 'membership-photos', depth: 0, pagination: false, overrideAccess: true } as const
  const eski = await payload.find({ ...o, where: { iz: { exists: false } }, limit: 100, sort: '-id' })
  for (const s of eski.docs) {
    const b = s.filename ? await readFile(path.join(process.cwd(), 'private-uploads/azo-suratlari', path.basename(s.filename))).catch(() => null) : null
    izlar.delete(s.id)
    await payload.update({ collection: 'membership-photos', id: s.id, data: { iz: b ? await suratIzi(b).catch(() => '-') : '-' }, overrideAccess: true })
  }
  // eski suratning izi endi yozildi: hammasi qaytadan o‘qiladi
  if (eski.docs.length) oxirgi = 0
  await izlarniOl()
  const y = och(iz).map((v) => ({ iz: v, q: qisqaIz(v) }))
  // hammasi hammasi bilan: saytdan olingan (qirqilgan) begona surat qayta yuklansa, u yangi suratning aslida topiladi
  const mos: number[] = []
  let i = 0
  for (const [id, l] of [...izlar]) {
    if (++i % BOLAK === 0) await new Promise((r) => setImmediate(r)) // boshqa so‘rovlar kutib qolmasin
    if (id !== ozi && l.some((x) => y.some((v) => x.q && v.q && yaqinMi(x.q, v.q) && izFarqi(x.iz, v.iz, BIR_XIL) <= BIR_XIL))) mos.push(id)
  }
  if (!mos.length) return []
  // surat shu orada o‘chirilgan bo‘lishi mumkin
  const bor = new Set((await payload.find({ ...o, where: { id: { in: mos } }, limit: 0, select: {} })).docs.map((s) => s.id))
  for (const id of mos) if (!bor.has(id)) izlar.delete(id)
  return mos.filter((id) => bor.has(id))
}
