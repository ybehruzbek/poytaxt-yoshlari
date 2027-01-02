import { expect, it } from 'vitest'

import { toJoriyAlifbo, toYangiAlifbo } from '@/lib/alifbo'
import { ismShakli, otaIsmi } from '@/lib/ism'

it('“g‘” va “o‘” o‘rniga yozilgan begona harf to‘g‘ri harfga aylanadi', () => {
  for (const g of ['g‘', 'ğ', 'ǧ', 'ĝ', 'ġ', 'ģ', "g'", 'gʻ']) {
    expect(toYangiAlifbo(`ma${g}lub`)).toBe('mağlub')
    expect(toJoriyAlifbo(`ma${g}lub`)).toBe('mag‘lub')
  }
  for (const o of ['o‘', 'ö', 'ŏ', 'ő', 'õ']) {
    expect(toYangiAlifbo(`t${o}rt`)).toBe('tört')
    expect(toJoriyAlifbo(`t${o}rt`)).toBe('to‘rt')
  }
  expect(ismShakli('Niǧmatillayeva')).toBe('Nig‘matillayeva')
  // ikkala harfi begona bo‘lsa ham “o‘g‘li” ikki marta chiqmaydi
  for (const s of ['Umidjon Őg‘li', 'Shuhrat O‘ǧli', 'Nishon Uġli', 'Yusuf Ŏğli']) expect(otaIsmi(s, 'erkak').nom).toBe(`${s.split(' ')[0]} o‘g‘li`)
  // qoraqalpoqcha ism o‘z holicha qoladi
  expect(toYangiAlifbo('Ǵayratdin Gúlnaz')).toBe('Ǵayratdin Gúlnaz')
})
