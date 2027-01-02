import { expect, it } from 'vitest'

import { izQosh, qadam, royxati } from '@/components/boshqaruv/Orqaga'

const yur = (...l: string[]) => l.reduce<ReturnType<typeof izQosh>>((iz, u) => izQosh(iz, qadam(...(u.split('?').concat('').slice(0, 2) as [string, string]))), [])
const orqa = (...l: string[]) => yur(...l).at(-2)?.url
const B = '/boshqaruv', A = `${B}/azolar`, K = `${B}/kiruvchi/azolik`

it('a’zo ochilganda “Orqaga” o‘sha saralangan ro‘yxatga qaytaradi', () => {
  expect(orqa(B, `${A}?q=ali&sahifa=3`, `${K}?holat=all&id=7`)).toBe(`${A}?q=ali&sahifa=3`)
})
it('bo‘lim ichidagi yozuvdan avval ro‘yxatga, keyin bosh sahifaga', () => {
  expect(orqa(B, K, `${K}?id=1`, `${K}?id=2`, `${K}?id=3`)).toBe(K)
  expect(orqa(B, K, `${K}?id=1`, K)).toBe(B)
})
it('navbatdan kirib o‘nta ariza ko‘rilsa ham bosh sahifaga qaytadi', () => {
  const l = Array.from({ length: 10 }, (_, n) => `${K}?id=${n + 1}`)
  expect(orqa(B, ...l)).toBe(B)
  expect(orqa(B, ...l, K)).toBe(B) // navbat tugadi: yopilgan ariza qayta ochilmaydi
})
it('to‘g‘ridan to‘g‘ri kirilsa, yozuvning o‘z ro‘yxati', () => {
  expect(orqa(`${K}?holat=all&id=5`)).toBeUndefined()
  expect(royxati(K, 'holat=all&id=5')).toBe(`${K}?holat=all`)
})
