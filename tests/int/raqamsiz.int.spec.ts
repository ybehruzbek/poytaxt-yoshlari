import { expect, it } from 'vitest'

import { raqamsiz } from '@/lib/yetakchi/suhbat'

it('yetakchiga o‘tadigan matnda telefon raqami yopiladi, boshqa raqamlar qoladi', () => {
  expect(raqamsiz('Telefonim +998 90 123-45-67, yozing')).toBe('Telefonim [telefon raqami], yozing')
  expect(raqamsiz('raqam 901234567')).toBe('raqam [telefon raqami]')
  for (const x of ['Guvohnomam FYK-2026-0059, sanasi 01.11.2026', 'Ingliz tili 3-fakulteti, 2026-01949', '2025-2026-yil 141-guruh']) expect(raqamsiz(x)).toBe(x)
})
