import { expect, it } from 'vitest'

import { izQosh } from '@/components/boshqaruv/Orqaga'

it('o‘nta ariza ko‘rilgandan keyin ham “Orqaga” kelgan sahifaga qaytaradi', () => {
  let iz = izQosh([], '/boshqaruv', '/boshqaruv')
  iz = izQosh(iz, '/boshqaruv/kiruvchi/azolik', '/boshqaruv/kiruvchi/azolik?id=1')
  for (let n = 2; n < 12; n++) iz = izQosh(iz, '/boshqaruv/kiruvchi/azolik', `/boshqaruv/kiruvchi/azolik?id=${n}`)
  expect(iz.map((x) => x.url)).toEqual(['/boshqaruv', '/boshqaruv/kiruvchi/azolik?id=11'])
  // a’zo kartasiga kirib qaytilsa, o‘sha ariza ochiq turadi
  iz = izQosh(iz, '/boshqaruv/shaxs/5', '/boshqaruv/shaxs/5')
  expect(iz[iz.length - 2].url).toBe('/boshqaruv/kiruvchi/azolik?id=11')
  iz = izQosh(iz, '/boshqaruv/kiruvchi/azolik', '/boshqaruv/kiruvchi/azolik?id=11')
  expect(iz).toHaveLength(2)
  expect(izQosh(iz, '/boshqaruv', '/boshqaruv')).toHaveLength(1)
})
