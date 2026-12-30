import { mkdtempSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { kichikSurat } from '@/lib/guvohnoma/kichik-surat'
import { navbatda } from '@/lib/guvohnoma/navbat'

describe('kichik suratlar', () => {
  it('guvohnoma chizish navbati band bo‘lsa ham kutmaydi', async () => {
    const f = path.join(mkdtempSync(path.join(os.tmpdir(), 'surat-')), 'a.jpg')
    await sharp({ create: { width: 600, height: 800, channels: 3, background: '#a33' } }).jpeg().toFile(f)
    let boshat = () => {}
    const uzoq = navbatda(() => new Promise<void>((r) => (boshat = r)))
    const l = await Promise.all(Array.from({ length: 80 }, (_, i) => kichikSurat(f, { width: 96, height: 128 + (i % 8), fit: 'cover' })))
    expect(l.every((b) => b.length > 0)).toBe(true)
    // takror so‘ralgani xotiradan qaytadi
    expect(await kichikSurat(f, { width: 96, height: 128, fit: 'cover' })).toBe(l[72])
    boshat()
    await uzoq
  })
})
