import { describe, expect, it } from 'vitest'

import { fakultetAniqla } from '@/lib/guvohnoma/nom-mos'

const L = ['Roman-german filologiyasi fakulteti', 'Ingliz tili 1-fakulteti', 'Ingliz tili 3-fakulteti', 'Amaliy matematika va intellektual texnologiyalar fakulteti', 'Dizayn fakulteti', 'Tarix fakulteti', 'Iqtisodiyot fakulteti']
describe('fakultet nomi tayyor ro‘yxat bilan solishtiriladi', () => {
  it('bugungi haqiqiy xatolarni topadi', () => {
    for (const [x, y] of [['Raman-german filologiyasi', 0], ['Roman-german filalogiyasi fakulteti', 0], ['Roman-german filiologiyasi', 0], ['Inglis tili 1- fakulteti', 1], ['Amaliy matematika va intelektual texnalogiyalar', 3], ['Dizayin', 4]] as const) expect(fakultetAniqla(x, L), x).toEqual({ oxshash: L[y] })
  })
  it('faqat yozilish shakli farq qilsa, ro‘yxatdagisini oladi', () => {
    expect(fakultetAniqla('roman-German  Filologiyasi', L)).toEqual({ nom: L[0] })
    expect(fakultetAniqla('Ingliz tili 3 fakulteti', L)).toEqual({ nom: L[2] })
  })
  it('boshqa fakultetga tegmaydi va tasdiqlangan nomni qoldiradi', () => {
    expect(fakultetAniqla('Ingliz tili 2-fakulteti', L)).toEqual({ nom: 'Ingliz tili 2-fakulteti' })
    expect(fakultetAniqla('Biologiya', L)).toEqual({ nom: 'Biologiya fakulteti' })
    expect(fakultetAniqla('Raqamli iqtisodiyot', L)).toEqual({ nom: 'Raqamli iqtisodiyot fakulteti' })
    expect(fakultetAniqla('Dizayin', L, true)).toEqual({ nom: 'Dizayin fakulteti' })
  })
})
