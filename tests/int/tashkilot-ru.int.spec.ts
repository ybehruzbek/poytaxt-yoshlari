import { describe, expect, it } from 'vitest'

import { OTTLAR } from '@/config/ottlar'
import muassasalar from '@/config/muassasalar.json'
import { tashkilotRu } from '@/lib/til/tashkilot'

describe('tashkilot nomining ruschasi', () => {
  it.each([
    ['Toshkent davlat iqtisodiyot universiteti', 'Ташкентский государственный экономический университет'],
    ['Yangihayot tumani, 292-maktab', 'Янгихаётский район, школа № 292'],
    ['Navoiy shahri, 12-maktab (IDUM)', 'Город Навои, специализированная школа № 12'],
    ['Asaka tuman 4-son texnikumi', 'Техникум № 4 Асакинского района'],
    ['Andijon viloyati “yashil” texnikumi', '“Зеленый” техникум Андижанской области'],
    ['1-son Nukus Abu Ali ibn Sino nomidagi Jamoat salomatligi texnikumi', 'Нукусский техникум № 1 общественного здоровья имени Абу Али ибн Сино'],
    ['Sirg‘ali tumani, Target-international School xususiy maktabi', 'Сергелийский район, частная школа Target-international School'],
    ['Shayxontohur tumani, Toshkent davlat yuridik universiteti huzuridagi M.S.Vosiqova nomidagi akademik litsey', 'Шайхантахурский район, академический лицей имени М.С. Васиковой, Ташкентский государственный юридический университет'],
    ['Yunusobod tumani hokimligi', 'Хокимият Юнусабадского района'],
    ['Yakka tartibdagi tadbirkor, turizm', 'Индивидуальный предприниматель, туризм'],
  ])('%s', (uz, ru) => expect(tashkilotRu(uz)).toBe(ru))
  it('firma, bank va brendlar o‘zgarmaydi', () => {
    for (const x of ['“Korzinka” MChJ, chakana savdo', '“Agrobank” ATB', 'Tashkent Perfect University', 'Rosen', 'Target International School, ta’lim', 'Sharq tibbiyot texnikumi']) expect(tashkilotRu(x)).toBeNull()
  })
  it('oddiy gaplarni tashkilot deb o‘ylamaydi', () => {
    for (const x of ['Umumiy', 'Yetakchingizga yozing', 'Toshkent', 'Tadbirlar, koordinatorlik']) expect(tashkilotRu(x)).toBeNull()
  })
  it('ro‘yxatlardagi nomlarning ko‘pi qamrab olingan', () => {
    const o = OTTLAR.flatMap((h) => h.ott).filter((x) => /universitet|institut|akademiya|konservatoriya/i.test(x) && !/ of /.test(x))
    expect(o.filter((x) => !tashkilotRu(x))).toEqual([])
    const m = Object.values(muassasalar as Record<string, Record<string, string[]>>).flatMap((h) => Object.entries(h).flatMap(([t, l]) => l.map((n) => (n.startsWith(t.replace(/ (tumani|shahri)$/, '')) ? n : `${t}, ${n}`))))
    expect(m.filter((x) => tashkilotRu(x)).length / m.length).toBeGreaterThan(0.97)
  })
})
