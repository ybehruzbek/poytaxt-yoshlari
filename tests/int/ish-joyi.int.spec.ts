import { describe, expect, it } from 'vitest'

import { toYangiAlifbo } from '@/lib/alifbo'
import { ISH_TURI, ishJoyi, ishJoyiXatosi, SOHALAR } from '@/lib/ish-joyi'

describe('Ish joyi', () => {
  it('tasniflagichdagi hamma tur va soha bor, takrorlanmaydi', () => {
    expect(ISH_TURI.filter((x) => /^\d{3}$/.test(x.v)).length).toBe(24)
    expect(new Set(SOHALAR.map((x) => x.v)).size).toBe(88)
    expect(new Set(ISH_TURI.map((x) => x.v)).size).toBe(ISH_TURI.length)
  })
  it('guvohnomadagi yozuv', () => {
    expect(ishJoyi('152', 'Rosen', '47')).toBe('“Rosen” MChJ, chakana savdo')
    for (const x of ['"Rosen" MCHJ', 'OOO «Rosen»', 'Rosen mchj', '“Rosen” mas’uliyati cheklangan jamiyati']) expect(ishJoyi('152', x, '62')).toBe('“Rosen” MChJ, axborot texnologiyalari')
    expect(ishJoyi('420', '', '56')).toBe('Yakka tartibdagi tadbirkor, umumiy ovqatlanish')
    expect(ishJoyi('270', 'Yunusobod tumani, 17-maktab', '85')).toBe('Yunusobod tumani, 17-maktab')
    expect(ishJoyi('153', 'Xalq banki', '64')).toBe('“Xalq banki” AJ')
    expect(ishJoyi('130', 'Baraka fermer xo‘jaligi', '01')).toBe('“Baraka” fermer xo‘jaligi, qishloq xo‘jaligi')
    expect(ishJoyi('160', 'Toshkent metropoliteni', '49')).toBe('“Toshkent metropoliteni” unitar korxonasi')
    expect(ishJoyi('310', 'Artel', '27')).toBe('Artel filiali, elektr uskunalar ishlab chiqarish')
    expect(ishJoyi('152', 'OOO', '47')).toBe('“OOO” MChJ, chakana savdo')
  })
  it('to‘liq bo‘lmasa, sababi aytiladi', () => {
    expect(ishJoyiXatosi('', 'Rosen', '47')).toMatch(/turini/)
    expect(ishJoyiXatosi('152', '', '47')).toMatch(/nomini/)
    expect(ishJoyiXatosi('152', 'Rosen', '')).toMatch(/sohasini/)
    expect(ishJoyiXatosi('270', '17-maktab', '85')).toMatch(/Tumanini/)
    expect(ishJoyiXatosi('270', 'Yunusobod tumani, 17-maktab', '85')).toBeNull()
    expect(ishJoyiXatosi('420', '', '47')).toBeNull()
  })
  it('yangi alifboda', () => {
    expect(toYangiAlifbo(ishJoyi('152', 'Rosen', '47'))).toBe('“Rosen” MÇJ, çakana savdo')
  })
})
