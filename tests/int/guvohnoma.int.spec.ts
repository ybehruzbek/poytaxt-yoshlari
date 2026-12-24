import { describe, expect, it } from 'vitest'

import { guvohnomaHolati } from '@/lib/guvohnoma/daraja'
import { amalQilishMuddati, bugunSana, nuqtali, sanaTogri, yosh } from '@/lib/guvohnoma/muddat'
import { rasmlarPdf } from '@/lib/guvohnoma/pdf'
import { qrKod } from '@/lib/guvohnoma/qr'

describe('guvohnoma: sana va muddat', () => {
  it('kalendarda yo‘q sanani rad etadi', () => {
    expect(sanaTogri('2006-02-29')).toBe(false)
    expect(sanaTogri('2008-02-29')).toBe(true)
    expect(sanaTogri('2006-3-5')).toBe(false)
  })
  it('yosh tug‘ilgan kunda oshadi', () => {
    expect(yosh('2012-12-24', '2026-12-23')).toBe(13)
    expect(yosh('2012-12-24', '2026-12-24')).toBe(14)
  })
  it('muddat 31 yoshga to‘lishdan bir kun oldin tugaydi', () => {
    expect(amalQilishMuddati('2006-03-15')).toBe('2037-03-14')
    expect(amalQilishMuddati('2008-02-29')).toBe('2039-02-28')
    expect(yosh('2006-03-15', '2037-03-14')).toBe(30)
  })
  it('bugungi sana Toshkent vaqti bo‘yicha', () => {
    expect(bugunSana(new Date('2026-12-31T19:30:00Z'))).toBe('2027-01-01')
    expect(nuqtali('2006-03-15')).toBe('15.03.2006')
  })
})

describe('guvohnoma: holat', () => {
  const m = { status: 'yangi', certRevokedAt: null, certValidUntil: '2037-03-14' }
  it('tasdiq, bekor va muddat', () => {
    expect(guvohnomaHolati(m, '2026-12-24')).toBe('kutilmoqda')
    expect(guvohnomaHolati({ ...m, status: 'qabul' }, '2026-12-24')).toBe('tasdiqlangan')
    expect(guvohnomaHolati({ ...m, status: 'rad' }, '2026-12-24')).toBe('bekor')
    expect(guvohnomaHolati({ ...m, status: 'qabul', certRevokedAt: '2026-12-25' }, '2026-12-26')).toBe('bekor')
    expect(guvohnomaHolati({ ...m, status: 'qabul' }, '2037-03-14')).toBe('tasdiqlangan')
    expect(guvohnomaHolati({ ...m, status: 'qabul' }, '2037-03-15')).toBe('muddati')
  })
})

describe('guvohnoma: fayllar', () => {
  it('QR o‘lchami matn uzunligiga mos', () => {
    expect(qrKod('A').length).toBe(21)
    expect(qrKod('https://yoshkent.uz/uz/tekshiruv/ABCDEFGHJKMN').length).toBe(33)
    expect(() => qrKod('x'.repeat(200))).toThrow()
  })
  it('PDF jadvali obyektlar joyiga to‘g‘ri ko‘rsatadi', () => {
    const b = rasmlarPdf([1, 2].map(() => ({ jpeg: Buffer.from([0xff, 0xd8, 0xff, 0xd9]), w: 1, h: 1 })), { w: 85.6, h: 54 }, 'A’zolik')
    const t = b.toString('latin1')
    const joylar = [...t.matchAll(/^(\d{10}) 00000 n /gm)].map((x) => Number(x[1]))
    expect(joylar).toHaveLength(9)
    joylar.forEach((j, i) => expect(t.slice(j).startsWith(`${i + 1} 0 obj`)).toBe(true))
  })
})
