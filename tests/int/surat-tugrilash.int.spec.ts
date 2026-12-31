// @vitest-environment node
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { suratTayyorla } from '@/lib/guvohnoma/surat'
import { suratOlchovi, TALAB_BOYI, TALAB_ENI } from '@/lib/guvohnoma/surat-talab'

/** Shartli hujjat surati: fon, soch, yuz va kiyim */
const chiz = async (o: { w?: number; h?: number; fon?: string; k?: number; ust?: string; kul?: boolean }) => {
  const { w = 900, h = 1200, fon = '#ffffff', k = 1, ust = '', kul } = o
  const x = w / 2
  const y = h * 0.42
  const s = (h / 1200) * k
  const svg = `<svg width="${w}" height="${h}"><rect width="100%" height="100%" fill="${fon}"/><path d="M${x - 400 * s} ${y + 800 * s} Q${x - 380 * s} ${y + 400 * s} ${x} ${y + 370 * s} Q${x + 380 * s} ${y + 400 * s} ${x + 400 * s} ${y + 800 * s} Z" fill="#1c2436"/><rect x="${x - 80 * s}" y="${y + 200 * s}" width="${160 * s}" height="${220 * s}" fill="#d9a184"/><ellipse cx="${x}" cy="${y - 60 * s}" rx="${225 * s}" ry="${290 * s}" fill="#1a1412"/><ellipse cx="${x}" cy="${y + 20 * s}" rx="${190 * s}" ry="${260 * s}" fill="#e0aa8c"/>${ust}</svg>`
  let p = sharp(Buffer.from(svg)).flatten()
  if (kul) p = p.greyscale()
  return new File([new Uint8Array(await p.toColourspace('srgb').png().toBuffer())], 'a.png', { type: 'image/png' })
}
const natija = async (f: File) => {
  const r = await suratTayyorla(f)
  if ('xato' in r) return { xato: r.xato, o: null, b: null }
  const b = await sharp(r.surat).resize(TALAB_ENI, TALAB_BOYI).removeAlpha().raw().toBuffer()
  return { xato: null, o: suratOlchovi(b, 3), b: await sharp(r.surat).removeAlpha().raw().toBuffer() }
}

describe('surat o‘zi to‘g‘rilanadi', () => {
  it('oddiy surat qabul qilinadi', async () => {
    expect((await natija(await chiz({}))).xato).toBeNull()
  })
  it('uzoqda turgan odam yaqinlashtiriladi', async () => {
    const yaqin = (await natija(await chiz({}))).o!
    const uzoq = (await natija(await chiz({ w: 1500, h: 2000, k: 0.4 }))).o!
    expect(Math.abs(uzoq.eni - yaqin.eni)).toBeLessThan(0.08)
    expect(Math.abs(uzoq.markaz - 0.5)).toBeLessThan(0.05)
  })
  it('chetdagi chiziq va ramka kesiladi', async () => {
    const r = await natija(await chiz({ ust: '<rect x="0" y="22" width="900" height="8" fill="#127a3a"/><rect x="0" y="0" width="10" height="1200" fill="#222"/>' }))
    expect(r.xato).toBeNull()
    const qora = (x: number, y: number) => r.b![(y * 720 + x) * 3] < 200
    expect(Array.from({ length: 40 }, (_, y) => qora(100, y)).some(Boolean)).toBe(false)
    expect(Array.from({ length: 20 }, (_, x) => qora(x, 200)).some(Boolean)).toBe(false)
  })
  it('xira va tusli, lekin tekis fon oqartiriladi', async () => {
    const r = await natija(await chiz({ fon: '#bcc4d2' }))
    expect(r.xato).toBeNull()
    expect(r.o!.yorug).toBeGreaterThan(235)
    expect(r.o!.ten).toBeLessThan(10)
  })
  it('to‘q yoki rangli fon va oq-qora surat qabul qilinmaydi', async () => {
    expect((await natija(await chiz({ fon: '#2f6fb5' }))).xato).toMatch(/fon/i)
    expect((await natija(await chiz({ kul: true }))).xato).toMatch(/oq-qora/)
  })
})
