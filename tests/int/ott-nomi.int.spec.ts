import { describe, expect, it } from 'vitest'

import { OTT_BOSHQA_NOMI, OTTLAR } from '@/config/ottlar'
import { ottTop, oxshashOttlar } from '@/lib/joy-nomi'

const hammasi = OTTLAR.flatMap((x) => x.ott)
const H = 'Harbiy xavfsizlik va mudofaa universiteti'

describe('Harbiy va huquq-tartibot OTTlari', () => {
  it('boshqa nomlar faqat ro‘yxatdagi muassasaga bog‘langan va takrorlanmaydi', () => {
    for (const k of Object.keys(OTT_BOSHQA_NOMI)) expect(hammasi).toContain(k)
    const l = Object.values(OTT_BOSHQA_NOMI).flat()
    expect(new Set(l).size).toBe(l.length)
    expect(new Set(hammasi).size).toBe(hammasi.length)
  })
  it.each([
    ['Ichki Ishlar Vazirligi Akademiyasi', 'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi'],
    ['IIV akademiyasi', 'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi'],
    ['ИИВ академияси', 'O‘zbekiston Respublikasi Ichki ishlar vazirligi akademiyasi'],
    ['Qurolli kuchlar akademiyasi', `O‘zbekiston Respublikasi ${H}`],
    [H, `O‘zbekiston Respublikasi ${H}`],
    ['Chirchiq oliy tank qo‘mondonlik-muhandislik bilim yurti', `${H} Quruqlikdagi qo‘shinlar instituti`],
    ['DXX akademiyasi', 'Davlat xavfsizlik xizmati akademiyasi'],
    ['FVV akademiyasi', 'O‘zbekiston Respublikasi Favqulodda vaziyatlar vazirligi akademiyasi'],
  ])('%s', (yozilgan, rasmiy) => expect(ottTop(yozilgan, hammasi)).toBe(rasmiy))
  it('noma’lum nom taxmin qilinmaydi', () => expect(ottTop('Harbiy institut', hammasi)).toBeNull())
  it('o‘xshash nom taklif qilinadi, umumiy so‘zlar hisobga olinmaydi', () => {
    const l = [...hammasi, 'Toshkent shahridagi Inha universiteti', 'Toshkent davlat iqtisodiyot universiteti']
    expect(oxshashOttlar('Inha University in Incheon,South Korea', l)[0]).toBe('Toshkent shahridagi Inha universiteti')
    expect(oxshashOttlar('Toshkent iqtisodiot va pedagogika oliygohi', l)[0]).toBe('Toshkent iqtisodiyot va pedagogika universiteti')
    expect(oxshashOttlar('Samarqand agroinovatsiya instituti', l)[0]).toBe('Samarqand agroinnovatsiyalar va tadqiqotlar instituti')
    expect(oxshashOttlar('pedagogika oliygohi', l)).toEqual([])
    expect(oxshashOttlar('Seoul National University', l)).toEqual([])
    expect(oxshashOttlar('Toshkent davlat universiteti', l)).toEqual([])
  })
})
