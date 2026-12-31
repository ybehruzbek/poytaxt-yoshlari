import { describe, expect, it } from 'vitest'

import { HAMMA_MAYDON, type Javoblar, MAXFIY, maydonNomi, QADAMLAR } from '@/lib/anketa/maydonlar'
import { jshshirXatosi, moslash, ortiqchasiz, qadamlar, tozala, xatolar, yoshi } from '@/lib/anketa/tekshiruv'
import { och, shifrla } from '@/lib/maxfiy'
import { ruscha } from '@/lib/til/ruscha'

const ODAM = { birthDate: '2005-03-13', gender: 'erkak' as const, bugun: '2026-12-31' }

describe('bosqich anketasi', () => {
  it('maydon kalitlari takrorlanmaydi, hujjat va yaqinlari maxfiy', () => {
    const k = HAMMA_MAYDON.map((m) => m.k)
    expect(new Set(k).size).toBe(k.length)
    for (const x of ['seriya', 'raqam', 'bergan', 'jshshir', 'millat', 'yaqin1Tel', 'yaqin2Ism', 'sharoit', 'tel2']) expect(MAXFIY.has(x), x).toBe(true)
  })
  it('JSHSHIR tug‘ilgan sana va jinsga solishtiriladi', () => {
    expect(jshshirXatosi('51303051234567', ODAM)).toBeNull()
    expect(jshshirXatosi('61303051234567', ODAM)).toMatch(/jins/)
    expect(jshshirXatosi('51403051234567', ODAM)).toMatch(/sana/)
    expect(jshshirXatosi('31303051234567', ODAM)).toMatch(/sana/) // 1905-yil
    expect(jshshirXatosi('5130305123456', ODAM)).toMatch(/14/)
  })
  it('o‘z javobi qabul qilinadi, ro‘yxatdagisi takrorlanmaydi', () => {
    expect(moslash('dizayn', ['Dizayn'])).toBe('Dizayn')
    expect(moslash('chang chalish', ['Dizayn'])).toBe('Chang chalish')
    expect(moslash('25 ta', ['2–5 ta'])).toBe('25 ta')
    expect(moslash('IELTS 6.0', ['IELTS 6,0'])).toBe('IELTS 6,0')
    expect(tozala({ konikma: ['montaj', 'Montaj', ' ', 5, 'Hind raqsi'] }).konikma).toEqual(['Montaj', 'Hind raqsi'])
    expect(tozala({ kurs: '2-\u2060kurs' }).kurs).toBe('2-kurs')
    expect(xatolar([QADAMLAR[0]], tozala({ hujjat: 'Boshqa narsa' }), ODAM).hujjat).toBe('Ro‘yxatdan tanlang.')
  })
  it('begona maydon va noto‘g‘ri tur tushib qoladi', () => {
    expect(tozala({ level: 'peshqadam', __proto__: { a: 1 }, millat: ['x'], konikma: 'matn' })).toEqual({})
    expect(tozala(null)).toEqual({})
    expect(tozala([1])).toEqual({})
  })
  it('hammasi majburiy, saqlangan maxfiy maydon qayta so‘ralmaydi', () => {
    const e = xatolar([QADAMLAR[0]], {}, ODAM)
    expect(Object.keys(e)).toEqual(QADAMLAR[0].b.flatMap((b) => b.m).filter((m) => !m.ixtiyoriy).map((m) => m.k))
    expect(xatolar([QADAMLAR[0]], {}, ODAM, new Set(['jshshir'])).jshshir).toBeUndefined()
  })
  it('sharti bajarilmagan savol so‘ralmaydi va saqlanmaydi', () => {
    const j: Javoblar = { ish: 'Ishlamayman', tashkilot: 'Eski ish joyi' }
    expect(xatolar([QADAMLAR[2]], j, ODAM).tashkilot).toBeUndefined()
    expect(ortiqchasiz(j)).toEqual({ ish: 'Ishlamayman' })
  })
  it('bosqichga qarab qadamlar qo‘shiladi', () => {
    expect(qadamlar('faol').map((q) => q.k)).not.toContain('loyiha')
    expect(qadamlar('tashabbuskor').map((q) => q.k)).toContain('loyiha')
    expect(qadamlar('peshqadam').length).toBe(QADAMLAR.length)
    expect(yoshi('2009-01-01', '2026-12-31')).toBe(17)
    expect(yoshi('2008-12-31', '2026-12-31')).toBe(18)
  })
  it('shifr faqat shu a’zoga ochiladi', () => {
    process.env.PAYLOAD_SECRET ||= 'sinov'
    const s = shifrla('{"jshshir":"1"}', 'anketa:1:maxfiy')
    expect(och(s, 'anketa:1:maxfiy')).toBe('{"jshshir":"1"}')
    expect(och(s, 'anketa:2:maxfiy')).toBeNull()
  })
  it('savollar ruschaga o‘girilgan, panelda savol emas nomi turadi', () => {
    const yoq = QADAMLAR.flatMap((q) => [q.t, q.izoh, ...q.b.flatMap((b) => [b.t ?? '', ...b.m.flatMap((m) => [m.t, m.izoh ?? ''])])]).filter((t) => /\p{L}/u.test(t) && !['Instagram', 'LinkedIn'].includes(t) && ruscha(t) === null)
    expect(yoq).toEqual([])
    expect(HAMMA_MAYDON.map(maydonNomi).filter((t) => /ngiz|siz(mi)?$/.test(t))).toEqual([])
  })
})
