import 'server-only'

import { readFile } from 'node:fs/promises'
import path from 'node:path'

import type { Payload } from 'payload'
import sharp from 'sharp'

import { BIR_XIL, IZ_BOYI, IZ_ENI, izFarqi } from './surat-farqi'

/** Suratning kichik kulrang nusxasi (24×32): bitta rasm qayta yuklansa yoki siqilsa ham deyarli o‘zgarmaydi. Yuzni tanimaydi, faqat o‘sha rasmni topadi */
const nusxa = async (b: Buffer) => (await sharp(b, { limitInputPixels: 50_000_000 }).rotate().flatten({ background: '#fff' }).greyscale().resize(IZ_ENI, IZ_BOYI, { fit: 'fill' }).raw().toBuffer()).toString('base64')
/** Qirqilgan va yuklangan asl surat izi: qirqish har safar bir oz farq qilishi mumkin, asl kadr esa bir xil qoladi */
export const suratIzi = async (qirqilgan: Buffer, asl?: Buffer) => [await nusxa(qirqilgan), ...(asl ? [await nusxa(asl)] : [])].join('.')

/** Shu surat bilan avval guvohnoma olgan a’zolar suratlari. Izi hali hisoblanmagan eski suratlar shu yerda (bir safarda 100 tagacha) to‘ldiriladi */
export async function oxshashSuratlar(payload: Payload, iz: string, ozi?: number): Promise<number[]> {
  const o = { collection: 'membership-photos', depth: 0, pagination: false, overrideAccess: true } as const
  const eski = await payload.find({ ...o, where: { iz: { exists: false } }, limit: 100, sort: '-id' })
  for (const s of eski.docs) {
    const b = s.filename ? await readFile(path.join(process.cwd(), 'private-uploads/azo-suratlari', path.basename(s.filename))).catch(() => null) : null
    await payload.update({ collection: 'membership-photos', id: s.id, data: { iz: b ? await suratIzi(b).catch(() => '-') : '-' }, overrideAccess: true })
  }
  const r = await payload.find({ ...o, where: { iz: { exists: true } }, limit: 0, select: { iz: true } })
  const och = (s: string) => s.split('.').map((x) => Buffer.from(x, 'base64'))
  const y = och(iz)
  // hammasi hammasi bilan: saytdan olingan (qirqilgan) begona surat qayta yuklansa, u yangi suratning aslida topiladi
  return r.docs.filter((s) => s.id !== ozi && och(s.iz ?? '').some((x) => y.some((v) => izFarqi(x, v) <= BIR_XIL))).map((s) => s.id)
}
