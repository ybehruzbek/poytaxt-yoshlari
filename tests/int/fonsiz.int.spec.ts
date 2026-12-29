import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { fonsiz } from '@/lib/guvohnoma/fonsiz'

// oddiy “odam”: to‘q bosh, to‘q kiyim, o‘rtada fon rangidagi ko‘ylak
const rasm = (fon: string, ortiq = '') => sharp(Buffer.from(`<svg width="480" height="640"><rect width="480" height="640" fill="${fon}"/>${ortiq}<circle cx="240" cy="230" r="110" fill="#6b4a38"/><path d="M20 640c0-160 90-230 220-230s220 70 220 230z" fill="#1b2230"/><path d="M190 420h100l-50 160z" fill="${fon}"/></svg>`)).png().toBuffer()
const alfa = async (b: Buffer, x: number, y: number) => (await sharp(b).extract({ left: x, top: y, width: 1, height: 1 }).raw().toBuffer())[3]

describe('Surat foni', () => {
  it('oq va ko‘k fon olinadi, odam va ko‘ylagi qoladi', async () => {
    for (const f of ['#ffffff', '#3f7fd0']) {
      const b = (await fonsiz(await rasm(f)))!
      expect(await Promise.all([alfa(b, 10, 10), alfa(b, 470, 200)])).toEqual([0, 0])
      expect(await Promise.all([alfa(b, 240, 230), alfa(b, 240, 470), alfa(b, 100, 600)])).toEqual([255, 255, 255])
    }
  })
  it('foni bir xil bo‘lmagan suratga tegilmaydi', async () => {
    expect(await fonsiz(await rasm('#ffffff', '<rect width="250" height="400" fill="#2f6b3a"/><rect x="380" width="100" height="300" fill="#8a4a20"/>'))).toBeNull()
  })
})
