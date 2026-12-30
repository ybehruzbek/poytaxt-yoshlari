import { expect, it } from 'vitest'

import { raqamsiz } from '@/lib/yetakchi/suhbat'

it('yetakchiga o‘tadigan matnda telefon raqami yopiladi, boshqa raqamlar qoladi', () => {
  expect(raqamsiz('Telefonim +998 90 123-45-67, yozing')).toBe('Telefonim [telefon raqami], yozing')
  expect(raqamsiz('raqam 901234567')).toBe('raqam [telefon raqami]')
  for (const x of ['90/123/45/67', '+998(90)123.45.67', '90 – 123 – 45 – 67', '9 0 1 2 3 4 5 6 7', '91.890.63.08', '+7 916 1234567', '+7 916 123-45-67', '0099890 1234567', '+49 151 234 567 89']) expect(raqamsiz(`tel: ${x}`), x).toBe('tel: [telefon raqami]')
  expect(raqamsiz('01.11.2026 901234567')).toBe('01.11.2026 [telefon raqami]')
  expect(raqamsiz('901234567 01.11.2026')).toBe('[telefon raqami] 01.11.2026')
  expect(raqamsiz('2026-01949, 90 123 45 67')).toBe('2026-01949, [telefon raqami]')
  for (const x of ['482 913', '482913', '482-913']) expect(raqamsiz(`kod: ${x}`)).toBe('kod: [kod]')
  for (const x of ['901234567, 90 7654321', '+998901234567, 90 7654321', '90 123 45 67, 90 765 43 21']) expect(raqamsiz(x), x).not.toMatch(/\d/)
  const t = performance.now()
  raqamsiz('1 '.repeat(1500) + 'a')
  expect(performance.now() - t).toBeLessThan(200)
  expect(raqamsiz('kodim 482913 edi')).toBe('kodim [kod] edi')
  for (const x of ['Guvohnomam FYK-2026-0059, sanasi 01.11.2026', 'Ingliz tili 3-fakulteti, 2026-01949', '2025-2026-yil 141-guruh']) expect(raqamsiz(x)).toBe(x)
})
