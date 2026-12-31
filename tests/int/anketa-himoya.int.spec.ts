import { describe, expect, it } from 'vitest'

import { maxfiyOzgardi, qoralamaUchun } from '@/lib/anketa/baza'
import { shifrla } from '@/lib/maxfiy'

describe('topshirilgan anketadagi hujjat', () => {
  const a = { member: 7, maxfiy: shifrla(JSON.stringify({ jshshir: '51303051234567', millat: 'O‘zbek' }), 'anketa:7:maxfiy') }
  it('ochiq javob o‘zgarsa, qayta kirish so‘ralmaydi', () => expect(maxfiyOzgardi(a, { jshshir: '51303051234567', millat: 'O‘zbek', baho: '4,8' })).toBe(false))
  it('hujjat almashsa, qo‘shilsa yoki o‘chsa, qayta kirish so‘raladi', () => {
    expect(maxfiyOzgardi(a, { jshshir: '51303051234568', millat: 'O‘zbek' })).toBe(true)
    expect(maxfiyOzgardi(a, { jshshir: '51303051234567', millat: 'O‘zbek', tel2: '+998901234567' })).toBe(true)
    expect(maxfiyOzgardi(a, { millat: 'O‘zbek' })).toBe(true)
  })
  it('eski sessiyada yozilgan hujjat qoralamaga tushmaydi', () => {
    const t = { ...a, toliqAt: '2026-12-31' }
    const j = { jshshir: '59999999999999', tel2: '+998901234567', baho: '4,8' }
    expect(qoralamaUchun(t, j, false)).toEqual({ baho: '4,8', jshshir: '51303051234567', millat: 'O‘zbek' })
    expect(qoralamaUchun(t, j, true)).toEqual(j)
    expect(qoralamaUchun(null, j, false)).toEqual(j) // hali topshirilmagan
  })
})
