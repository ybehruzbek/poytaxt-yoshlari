import { expect, it } from 'vitest'

import { foizMatn, qamrov } from '@/lib/boshqaruv/qamrov'

it('a’zolik talabalar soniga nisbatan foizda', () => {
  expect(qamrov(50, 200)).toBe(25)
  expect(qamrov(5, null)).toBeNull()
  expect(qamrov(5, 0)).toBeNull()
  expect([25, 2.44, 0.08, 0, 10, 0.004, null].map(foizMatn)).toEqual(['25%', '2,4%', '0,08%', '0%', '10%', '0,01% dan kam', '–'])
})
