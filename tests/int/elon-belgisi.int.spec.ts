import { describe, expect, it } from 'vitest'

import { toYangiAlifbo } from '@/lib/alifbo'
import { ruscha } from '@/lib/til/ruscha'
import { ELON_BELGI, elonmi } from '@/lib/yetakchi/elon-belgisi'

describe('e’longa yozilgan javob', () => {
  const sarlavha = `Namuna universiteti ${ELON_BELGI}`
  it('bot yuborgan har uch ko‘rinishda taniladi', () => {
    for (const x of [sarlavha, toYangiAlifbo(sarlavha), ruscha(sarlavha)!]) expect(elonmi(`${x}\n\nErtaga yig‘ilish`), x).toBe(true)
  })
  it('boshqa xabar e’lon emas', () => {
    for (const x of [undefined, '', 'Salom', `Matn ichida\n${sarlavha}`]) expect(elonmi(x)).toBe(false)
  })
})
