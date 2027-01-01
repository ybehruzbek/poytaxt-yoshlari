import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

import { olchovchi, satrlarga, sigdirish } from '@/lib/guvohnoma/satrlar'

const olchov = olchovchi(readFileSync('src/lib/guvohnoma/shrift/Inter-SemiBold.ttf'))
const JOY = { eni: 262, boyi: 76, eng: 17, kami: 9, oraliq: 1.14 }

describe('guvohnomadagi uzun nom', () => {
  it('harf eni shriftdan o‘qiladi', () => {
    expect(olchov('W')).toBeGreaterThan(olchov('i') * 2)
    expect(olchov('ii')).toBeCloseTo(olchov('i') * 2)
  })
  it('uzun yo‘nalish va fakultet joyidan oshmaydi, so‘z yo‘qolmaydi', () => {
    for (const nom of [
      '“Yoşlar daftari” va metsenatlik dasturlari, Amaliy matematika va intellektual texnologiyalar fakulteti',
      'Harbiy-vatanparvarlik loyihalari, Geologiya-qidiruv işlari texnikasi va texnologiyasi fakulteti',
      'Военно-патриотические проекты, факультет прикладной математики и интеллектуальных технологий',
    ]) {
      const x = sigdirish(nom, olchov, JOY)!
      expect(x.fs).toBeGreaterThanOrEqual(14)
      expect(x.satr.join(' ')).toBe(nom)
      expect(x.satr.length * x.fs * JOY.oraliq).toBeLessThanOrEqual(JOY.boyi)
      for (const s of x.satr) expect(olchov(s) * x.fs).toBeLessThanOrEqual(JOY.eni)
    }
  })
  it('bo‘linmaydigan uzun so‘z uchun harf kichrayadi, sig‘masa null', () => {
    expect(satrlarga('a'.repeat(60), olchov, 16, 262)).toBeNull()
    expect(sigdirish('a'.repeat(900), olchov, JOY)).toBeNull()
  })
})
