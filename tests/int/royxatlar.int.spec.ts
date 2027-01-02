// @vitest-environment node
import { expect, it } from 'vitest'

it('odamlar ro‘yxatlarining Excel fayllari va sonlari ochiladi', async () => {
  const { volontyorlar, volontyorlarExcel } = await import('@/lib/boshqaruv/volontyorlar')
  const { rahbarlar, rahbarlarExcel } = await import('@/lib/boshqaruv/rahbarlar')
  const { odamSonlari } = await import('@/lib/boshqaruv/odamlar')
  const s = await odamSonlari()
  for (const v of Object.values(s)) expect(v).toBeGreaterThanOrEqual(0)
  for (const q of [{}, { guruh: 'guvohnomasiz' }, { q: 'a', yonalish: 'Ekologiya', surat: 'yoq', tartib: 'joy' }]) {
    expect((await volontyorlar(q)).topildi).toBe((await volontyorlarExcel(q)).soni)
  }
  const [hammasi, yet, koord] = [await rahbarlarExcel({ holat: 'haqiqiy' }), await rahbarlarExcel({ lavozim: 'yetakchi', holat: 'haqiqiy' }), await rahbarlarExcel({ lavozim: 'koordinator', holat: 'haqiqiy' })]
  // yetakchi va koordinatorlar ro‘yxati kesishmaydi va hech kim tushib qolmaydi
  expect(yet.soni + koord.soni).toBe(hammasi.soni)
  const turlar = await Promise.all(['yonalish', 'fakultet', 'fakyonalish', 'hududiy'].map(async (l) => (await rahbarlar({ lavozim: l })).topildi))
  expect(turlar.reduce((a, b) => a + b, 0)).toBe((await rahbarlar({ lavozim: 'koordinator' })).topildi)
}, 60_000)
