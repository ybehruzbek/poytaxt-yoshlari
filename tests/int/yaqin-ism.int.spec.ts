import { describe, expect, it } from 'vitest'

import { yaqinIsm } from '@/lib/yetakchi/malumot'

describe('yetakchi ismini solishtirish', () => {
  it('yozilishidagi kichik farq boshqa odam emas', () => {
    expect(yaqinIsm('Hamidov Abdullo Abduqodir o‘g‘li', 'Hamidov Abdulloh Abduqodir o‘g‘li')).toBe(true)
    expect(yaqinIsm('Xo‘jayev Muxammad', 'Xojayev Muhammad Ali o‘g‘li')).toBe(true)
    expect(yaqinIsm('Abdulloh Hamidov', 'Hamidov Abdulloh')).toBe(true)
  })
  it('boshqa odam boshqa odamligicha qoladi', () => {
    expect(yaqinIsm('Qilichev Bunyod Ziyodulla o‘g‘li', 'Ravshanov G‘ulomjon Ilxomjon o‘g‘li')).toBe(false)
    expect(yaqinIsm('Tursunkulov Elbek', 'Xushvaqtov Quvonchbek')).toBe(false)
    expect(yaqinIsm('Muminov Islomjon Nozimjonovich', 'Turayeva Sevinch Shaymardon qizi')).toBe(false)
    expect(yaqinIsm('Karimov Ali', 'Karimov Sardor')).toBe(false)
    expect(yaqinIsm('Karimov Aziz', 'Karimova Aziza')).toBe(true)
    expect(yaqinIsm('Karimov Anvar', 'Rahimov Akbar')).toBe(false)
    expect(yaqinIsm('', 'Karimov Ali')).toBe(false)
  })
})
