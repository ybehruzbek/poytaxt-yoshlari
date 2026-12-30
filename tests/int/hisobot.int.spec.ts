import { describe, expect, it } from 'vitest'

import { chegara, davrOl, type Koord, kunlar, kunlik, son, tarkib, yonalishlar } from '@/lib/hisobot-turi'

const k = (post: string, direction: string | null, faculty: string | null = null, unit: string | null = null): Koord => ({ place: 'A', post, direction, faculty, unit })
describe('hisobot', () => {
  it('kunlar oy va yil chegarasidan to‘g‘ri o‘tadi', () => {
    expect(kunlar('2027-01-02', 4)).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'])
  })
  it('davrdan tashqari va sanasiz yozuvlar kunlik hisobga kirmaydi', () => {
    expect(kunlik([{ kun: '2026-12-30', n: 2 }, { kun: '2026-12-30', n: 3 }, { kun: '2026-12-01', n: 9 }, { kun: '', n: 1 }], '2026-12-30', 2)).toEqual([{ kun: '2026-12-29', n: 0 }, { kun: '2026-12-30', n: 5 }])
  })
  it('yo‘nalishlar: yettita asosiysi doim bor, turlicha yozilgani birlashadi', () => {
    const l = yonalishlar([k('yonalish', 'Media'), k('fakyonalish', 'media yo‘nalishi', 'Biznes'), k('yonalish', 'Kitobxonlik'), k('fakyonalish', 'KITOBXONLIK', 'Biznes'), k('fakultet', null, 'Biznes'), k('yonalish', null, null, 'Talaba qizlar')])
    expect(l.filter((x) => x.asosiy)).toHaveLength(7)
    expect(l.find((x) => x.nom === 'Media')).toMatchObject({ uni: 1, fak: 1 })
    expect(l.find((x) => x.nom === 'Talaba qizlar')).toMatchObject({ uni: 1 })
    expect(l.filter((x) => !x.asosiy)).toEqual([{ nom: 'Kitobxonlik', uni: 1, fak: 1, asosiy: false }])
  })
  it('tarkib: fakultet bir marta sanaladi', () => {
    expect(tarkib([k('fakultet', null, 'Biznes fakulteti'), k('fakyonalish', 'Media', 'biznes Fakulteti'), k('fakultet', null, null, 'Huquq'), k('yonalish', 'Media')])).toEqual({ yonalish: 1, fakultet: 2, fakyonalish: 1, fakultetlar: 2 })
  })
  it('o‘q chegarasi sonni sig‘diradi va yarmi butun chiqadi', () => {
    for (const n of [0, 1, 2, 3, 7, 11, 99, 100, 101, 1002, 8765]) {
      expect(chegara(n)).toBeGreaterThanOrEqual(n)
      expect(chegara(n) % 2).toBe(0)
    }
  })
  it('son bo‘linmas bo‘shliq bilan yoziladi, noto‘g‘ri davr 30 kun', () => {
    expect(son(1234567)).toBe('1\u00a0234\u00a0567')
    expect(davrOl('5')).toBe(30)
    expect(davrOl('90')).toBe(90)
  })
})
