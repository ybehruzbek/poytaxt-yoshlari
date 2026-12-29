import { describe, expect, it } from 'vitest'

import { ballOl, davrKaliti, davrOl, guruhi, hisobla, keyingi, oldingi, type Yozuv } from '@/lib/material/reyting'

const D = davrKaliti('2026-12')!
const T = (kun: number) => Date.parse(`2026-12-${String(kun).padStart(2, '0')}T12:00:00+05:00`)
const y = (place: string, kun: number, o: Partial<Yozuv> = {}): Yozuv => ({ place, holat: 'elon', sifat: 80, yuborildi: T(kun), qaytarilgan: 0, korish: 100, faollik: 1, ...o })
const TASH = ['A', 'B', 'C'].map((place) => ({ place, guruh: 'g' }))
const OXIR = Date.parse('2027-01-02T00:00:00+05:00')
const top = (l: ReturnType<typeof hisobla>, p: string) => l.find((x) => x.place === p)!

describe('Reyting', () => {
  it('davrlar Toshkent vaqti bo‘yicha', () => {
    expect(davrOl('oy', Date.parse('2026-12-31T20:00:00Z')).kalit).toBe('2027-01')
    expect(davrOl('chorak', T(10)).kalit).toBe('2026-ch4')
    expect(davrOl('hafta', T(29)).kalit).toBe('h2026-12-28')
    expect(davrOl('hafta', Date.parse('2026-12-27T23:00:00+05:00')).kalit).toBe('h2026-12-21')
    for (const k of ['h2026-12-28', '2026-12', '2026-ch4', '2026']) expect(davrKaliti(k)?.kalit).toBe(k)
    for (const k of ['h2026-12-29', '2026-13', '2026-ch5', 'x', '']) expect(davrKaliti(k)).toBeNull()
    expect([oldingi(D).kalit, keyingi(D).kalit]).toEqual(['2026-11', '2027-01'])
  })
  it('konsepsiyadagi misol: 83,8 va 58,9', () => {
    expect(ballOl({ sifat: 0.82, tasdiq: 12.5 / 15, muntazam: 1, hajm: Math.log(10) / Math.log(13), korish: 0.7, faollik: 0.5 })).toBe(83.8)
    expect(ballOl({ sifat: 0.48, tasdiq: 13.5 / 25, muntazam: 0.5, hajm: Math.log(11) / Math.log(13), korish: 0.9, faollik: 0.6 })).toBe(58.9)
  })
  it('ko‘p sifatsiz material oz va sifatlisidan o‘tmaydi', () => {
    const oz = [2, 9, 16, 23, 30].map((k) => y('A', k, { sifat: 88 }))
    const kop = Array.from({ length: 20 }, (_, i) => y('B', 1 + (i % 6), { sifat: 40, holat: i % 2 ? 'elon' : 'rad', korish: 300 }))
    const l = hisobla(D, TASH, [...oz, ...kop], OXIR)
    expect(top(l, 'A').orin).toBe(1)
    expect(top(l, 'B').orin).toBe(2)
  })
  it('qaytarilgan material ballni kamaytirmaydi, rad etilgani kamaytiradi', () => {
    const asos = [2, 9, 16].map((k) => y('A', k))
    const bir = (qosh: Yozuv[]) => top(hisobla(D, [TASH[0]], [...asos, ...qosh], OXIR), 'A').ball!
    expect(bir([y('A', 23, { holat: 'qaytarildi', sifat: null, qaytarilgan: 2 })])).toBeGreaterThanOrEqual(bir([]))
    expect(bir([y('A', 16, { holat: 'rad', sifat: null })])).toBeLessThan(bir([]))
  })
  it('uchtadan kam bo‘lsa, o‘rin berilmaydi; davrdan tashqarisi kirmaydi', () => {
    const l = hisobla(D, TASH, [y('A', 3), y('A', 9), y('B', 3, { yuborildi: T(1) - 40 * 86_400_000 })], OXIR)
    expect([top(l, 'A').orin, top(l, 'A').ball, top(l, 'A').yuborilgan]).toEqual([null, null, 2])
    expect(top(l, 'B').yuborilgan).toBe(0)
  })
  it('joriy davrda faqat o‘tgan haftalar talab qilinadi, eng yuqori ball 100 dan oshmaydi', () => {
    const l = hisobla(D, [TASH[0]], [1, 2, 3].map((k) => y('A', k, { sifat: 100 })), T(6))
    expect(top(l, 'A').qism!.muntazam).toBe(1)
    const k = hisobla(D, TASH, Array.from({ length: 60 }, (_, i) => y('A', 1 + (i % 30), { sifat: 100, korish: 1e6, faollik: 99 })), OXIR)
    expect(top(k, 'A').ball!).toBeLessThanOrEqual(100)
  })
  it('guruh talabalar soni bo‘yicha, o‘rin guruh ichida', () => {
    expect([guruhi(25_000), guruhi(5000), guruhi(900), guruhi(null)]).toEqual(['Yirik OTTlar', 'O‘rta OTTlar', 'Kichik OTTlar', 'Talabalar soni kiritilmagan'])
    const l = hisobla(D, [{ place: 'A', guruh: '1' }, { place: 'B', guruh: '2' }], ['A', 'B'].flatMap((p) => [2, 9, 16].map((k) => y(p, k, { sifat: p === 'A' ? 90 : 50 }))), OXIR)
    expect(l.map((x) => x.orin)).toEqual([1, 1])
  })
})
