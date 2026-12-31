import { describe, expect, it } from 'vitest'

import { azolikIstagi, mavzuTop } from '@/lib/mavzu'

describe('murojaat mavzusi', () => {
  it.each([
    ['Yotoqxona bo‘yicha shikoyatim bor', 'shikoyat'],
    ['Koordinator guvohnomasi kerak', 'koordinator'],
    ['Rasmimni almashtirsam bo‘ladimi', 'surat'],
    ['Мою фото не приняли', 'surat'],
    ['Familiyam xato yozilgan', 'azolik'],
    ['Гувохнома качон келади', 'azolik'],
    ['TAKLIF: kutubxona 24 soat ishlasin', 'taklif'],
    ['Rasmiy javob kutaman', 'boshqa'],
    ['Tadbirga taklif qilindim', 'boshqa'],
    ['ha, shunday', 'boshqa'],
  ])('%s', (matn, mavzu) => expect(mavzuTop(matn)).toBe(mavzu))
  it('matnsiz rasm surat masalasi, fayl emas', () => {
    expect(mavzuTop('', 'rasm')).toBe('surat')
    expect(mavzuTop('', 'fayl')).toBe('boshqa')
  })
  it('a’zolik istagi', () => {
    for (const x of ['Men ham a\'zo bo\'lmoqchiman', 'Aʼzo boʻlish', 'Yoshlar ittifoqiga kirish', 'Men qoshilmoqchiman', 'Аъзо бўлмоқчиман', 'Хочу вступить в союз']) expect(azolikIstagi(x), x).toBe(true)
    for (const x of ['Kutubxona ish vaqtini uzaytirish taklifi', 'A’zolik guvohnomamda familiyam xato', 'Axborot tizimi']) expect(azolikIstagi(x), x).toBe(false)
  })
})
