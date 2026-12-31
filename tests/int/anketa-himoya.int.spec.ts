import { describe, expect, it } from 'vitest'

import { maxfiyOzgardi } from '@/lib/anketa/baza'
import { shifrla } from '@/lib/maxfiy'

describe('topshirilgan anketadagi hujjat', () => {
  const a = { member: 7, maxfiy: shifrla(JSON.stringify({ jshshir: '51303051234567', millat: 'O‘zbek' }), 'anketa:7:maxfiy') }
  it('ochiq javob o‘zgarsa, qayta kirish so‘ralmaydi', () => expect(maxfiyOzgardi(a, { jshshir: '51303051234567', millat: 'O‘zbek', baho: '4,8' })).toBe(false))
  it('hujjat almashsa, qo‘shilsa yoki o‘chsa, qayta kirish so‘raladi', () => {
    expect(maxfiyOzgardi(a, { jshshir: '51303051234568', millat: 'O‘zbek' })).toBe(true)
    expect(maxfiyOzgardi(a, { jshshir: '51303051234567', millat: 'O‘zbek', tel2: '+998901234567' })).toBe(true)
    expect(maxfiyOzgardi(a, { millat: 'O‘zbek' })).toBe(true)
  })
})
