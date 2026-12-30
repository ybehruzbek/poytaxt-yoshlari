import { describe, expect, it } from 'vitest'

import { ballOl, ishonch } from '@/lib/tadbir/ball'
import { DOST, KOD_SONIYA, shaxsiyKod, shaxsiyOqi, yangiToken, ZAL, zalKodi, zalKodiTogri } from '@/lib/tadbir/kod'

describe('tadbir', () => {
  it('ball: vazifa va olib kelgan do‘stlari', () => {
    expect(ballOl({ qatnashchi: 2, yordamchi: 1, volontyor: 1, tashkilotchi: 0, dost: 3 })).toBe(20 + 20 + 25 + 15)
    expect(ishonch(2, 0)).toBeNull()
    expect(ishonch(4, 3)).toBe(75)
  })
  it('zal kodi: 2 daqiqagacha amal qiladi, boshqa tadbirga o‘tmaydi', () => {
    const t = 1_800_000_000_000
    const k = zalKodi('sir', 5, t)
    expect(zalKodiTogri('sir', 5, k, t)).toBe(true)
    expect(zalKodiTogri('sir', 5, k, t + 3 * KOD_SONIYA * 1000)).toBe(true)
    expect(zalKodiTogri('sir', 5, k, t + 4 * KOD_SONIYA * 1000)).toBe(false)
    expect(zalKodiTogri('sir', 5, zalKodi('sir', 5, t + KOD_SONIYA * 1000), t)).toBe(false) // kelajakdagi kod
    expect(zalKodiTogri('sir', 6, k, t)).toBe(false)
    expect(ZAL.exec(`k5_${k}`)?.[2]).toBe(k)
  })
  it('shaxsiy kod va do‘st havolasi', () => {
    const t = yangiToken()
    expect(shaxsiyOqi(shaxsiyKod(t))).toBe(t)
    expect(shaxsiyOqi('https://t.me/boshqa')).toBeNull()
    // taklif havolasidagi belgining o‘zi kirish kodi bo‘la olmaydi
    expect(shaxsiyOqi(`YOSHKENT:${t}`)).toBeNull()
    expect(shaxsiyOqi(`YOSHKENT:${t}.${'A'.repeat(22)}`)).toBeNull()
    expect(shaxsiyOqi(shaxsiyKod(t).replace(t, yangiToken()))).toBeNull()
    expect(DOST.exec(`d_${t}`)?.[1]).toBe(t)
  })
})
