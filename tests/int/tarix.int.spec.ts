import { describe, expect, it } from 'vitest'

import { radSabablari, ROYXATSIZ, TUZATISH } from '@/lib/guvohnoma/takror'
import { izohFarqi } from '@/lib/yetakchi/tarix'

describe('o‘zgarishlar tarixi', () => {
  it('jurnal izohini qatorlarga ajratadi', () => {
    expect(izohFarqi('Ismi: Ali → Vali; Otasining ismi: yo‘q → Karim o‘g‘li')).toEqual([{ t: 'Ismi', eski: 'Ali', yangi: 'Vali' }, { t: 'Otasining ismi', eski: '', yangi: 'Karim o‘g‘li' }])
  })
  it('tug‘ilgan sana va surat raqamini ko‘rsatmaydi, chala bo‘lakni tashlab ketadi', () => {
    expect(izohFarqi('Tug‘ilgan sanasi: 01.02.2005 → 02.02.2005; Surat almashtirildi (avvalgisi № 5); Familiy')).toEqual([{ t: 'Tug‘ilgan sanasi', eski: '', yangi: 'o‘zgartirildi' }, { t: 'Surat', eski: '', yangi: 'Yangi surat qo‘yildi' }])
  })
})
describe('a’zolik arizasini rad etish sababi', () => {
  it('tekshiruv topgan sabab birinchi turadi', () => {
    expect(radSabablari(ROYXATSIZ, { takror: false })[0]).toMatch(/ro‘yxatida topilmadi/)
    expect(radSabablari(null, { takror: true })[0]).toMatch(/avval berilgan/)
    expect(radSabablari(TUZATISH, { takror: true })[0]).toMatch(/tasdiqlanmadi/)
  })
  it('o‘qish joyi to‘g‘rilangan bo‘lsa, eski sabab taklif qilinmaydi', () => {
    expect(radSabablari(ROYXATSIZ, { takror: false, joyTogri: true }).join()).not.toMatch(/topilmadi/)
  })
})
