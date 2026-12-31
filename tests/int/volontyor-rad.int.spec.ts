import { describe, expect, it } from 'vitest'

import { ruscha } from '@/lib/til/ruscha'
import { volRadSabablari, volRadXabari } from '@/lib/guvohnoma/volontyor-rad'

describe('volontyorlik arizasini rad etish', () => {
  it('boshqa viloyatda birinchi sabab hudud, qayerga murojaat qilishi yozilgan', () => {
    const [s] = volRadSabablari('Namangan viloyati')
    expect(s).toContain('Namangan viloyati bo‘yicha Kengashiga')
    expect(volRadXabari(s)).toContain(`Sababi: ${s}.`)
    expect(volRadXabari(s)).not.toContain('qayta ariza')
    for (const x of ['Toshkent shahri', '', null, 'O‘zbekistondan tashqarida']) expect(volRadSabablari(x).join()).not.toContain('Kengashiga')
  })
  it('boshqa sababda qayta ariza berish mumkinligi aytiladi, nuqta takrorlanmaydi', () => {
    expect(volRadXabari('Suratingiz talabga mos emas.')).toBe('Volontyorlik arizangiz rad etildi.\nSababi: Suratingiz talabga mos emas.\n\nKamchilikni bartaraf etib, qayta ariza berishingiz mumkin. Savolingiz bo‘lsa, shu yerga yozing.')
  })
  it('ruscha ham bor', () => {
    for (const s of volRadSabablari('Namangan viloyati')) for (const q of volRadXabari(s).split('\n').filter(Boolean)) expect(ruscha(q), q).not.toBeNull()
  })
})
