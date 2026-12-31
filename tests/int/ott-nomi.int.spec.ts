import { describe, expect, it } from 'vitest'

import { OTT_BOSHQA_NOMI, OTTLAR } from '@/config/ottlar'
import { ottTop, oxshashOttlar } from '@/lib/joy-nomi'

const hammasi = OTTLAR.flatMap((x) => x.ott)
const H = 'Harbiy xavfsizlik va mudofaa universiteti'

const NIZOMIY = 'Nizomiy Ganjaviy nomidagi O‘zbekiston milliy pedagogika universiteti'

describe('Harbiy va huquq-tartibot OTTlari', () => {
  it('boshqa nomlar faqat ro‘yxatdagi muassasaga bog‘langan va takrorlanmaydi', () => {
    // Nizomiy universiteti ro‘yxatga boshqaruv panelidan qo‘shiladi
    for (const k of Object.keys(OTT_BOSHQA_NOMI)) expect([...hammasi, NIZOMIY]).toContain(k)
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

describe('inglizcha, imlo xatosi bilan yoki “nomidagi” qismisiz yozilgan nom', () => {
  const UZMU = 'Mirzo Ulug‘bek nomidagi O‘zbekiston Milliy universiteti'
  const GERSEN = 'Toshkent shahridagi A.I.Gersen nomidagi Rossiya davlat pedagogika universiteti filiali'
  const l = [...new Set([...hammasi, UZMU, NIZOMIY, GERSEN, 'Tashkent International University', 'Toshkent davlat tibbiyot universiteti', 'Toshkent davlat yuridik universiteti', 'Toshkent davlat iqtisodiyot universiteti', 'Toshkent davlat o‘zbek tili va adabiyoti universiteti', 'Sarbon universiteti', 'Digital University', 'Raqamli iqtisodiyot va agrotexnologiyalar universiteti', 'Toshkent shahridagi Inha universiteti'])]
  it.each([
    ['Toshkent Perfect university', 'Tashkent Perfect University'],
    ['Toshkent perfekt universiteti', 'Tashkent Perfect University'],
    ['Toshkent international university', 'Tashkent International University'],
    ['TASHKENT STATE MEDICAL UNIVERSITY', 'Toshkent davlat tibbiyot universiteti'],
    ['Toshhkent davlat yuridik unversiteti', 'Toshkent davlat yuridik universiteti'],
    ['Alisher Navoiy nomidagi Toshkent davlat o‘zbek tili va adabiyot unversiteti', 'Toshkent davlat o‘zbek tili va adabiyoti universiteti'],
    ['National University of Uzbekistan', UZMU],
    ['Sarbon University', 'Sarbon universiteti'],
    ['Toshkent davlat pedagogika universiteti', NIZOMIY],
    ['Gersen universiteti', GERSEN],
  ])('%s', (yozilgan, rasmiy) => expect(ottTop(yozilgan, l)).toBe(rasmiy))
  it.each(['Toshkent davlat universiteti', 'Milliy universitet', 'Xalqaro universitet', 'Inha University,Janubiy Korea', 'Sarbon Yurfak Universiteti', 'Asman unversiteti', 'Inavatsion Texnalogiyalar Universiteti', 'Wein Universität'])('“%s” taxmin qilinmaydi, xodim ko‘radi', (x) => expect(ottTop(x, l)).toBeNull())
  it('har bir rasmiy nom o‘zini topadi', () => {
    for (const x of l) expect(ottTop(x, l)).toBe(x)
  })
})
