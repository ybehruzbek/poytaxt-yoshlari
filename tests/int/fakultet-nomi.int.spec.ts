import { describe, expect, it } from 'vitest'

import { fakultetNomi } from '@/lib/guvohnoma/kengash-nomi'

describe('fakultet nomi', () => {
  it.each([
    ['Menejment', 'Menejment fakulteti'],
    ['Dizayn Fakulteti', 'Dizayn fakulteti'],
    ['Dizayn fakultet', 'Dizayn fakulteti'],
    ['Arxitektura fakilteti fakulteti', 'Arxitektura fakulteti'],
    ['Ijtimoiy fanlar fukulteti', 'Ijtimoiy fanlar fakulteti'],
    ['Business Management faculty', 'Business Management fakulteti'],
    ['Tabiiy fanlar oliy maktabi', 'Tabiiy fanlar oliy maktabi'],
    ['Tabiiy fanlar oliy maktabi fakulteti', 'Tabiiy fanlar oliy maktabi'],
    ['Iqtisodiyot maktabi', 'Iqtisodiyot maktabi'],
    ['', ''],
  ])('%s → %s', (a, b) => expect(fakultetNomi(a)).toBe(b))
})
