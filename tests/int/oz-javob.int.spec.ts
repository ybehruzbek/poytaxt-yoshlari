import { describe, expect, it } from 'vitest'

import { turi } from '@/lib/tgchat/oz-javob-turi'

describe('botga yozilgan kod, raqam va minnatdorlik', () => {
  it('saytga yoziladigan kod', () => {
    for (const x of ['698389', ' 021646 ', '698 389']) expect(turi(x)).toBe('kod')
  })
  it('telefon raqami', () => {
    for (const x of ['+998901234567', '901234567', '+998 88 001 29 77', '88 303 80 62 11']) expect(turi(x)).toBe('raqam')
  })
  it('faqat minnatdorlik', () => {
    for (const x of ['Rahmat', 'raxmat 😍', 'Rahmat katta🥹🫶', 'hop rahmat', 'Ok', 'Thank you', 'Рахмат']) expect(turi(x), x).toBe('rahmat')
  })
  it('savol va noaniq matn xodimga boradi', () => {
    for (const x of ['Kod kelmayapti', 'Rahmat, lekin guvohnomam kelmadi', '777', '54', 'Guvohnomani qanday olaman', 'yo‘q rahmat kerak emas', '2026']) expect(turi(x), x).toBeNull()
  })
})
