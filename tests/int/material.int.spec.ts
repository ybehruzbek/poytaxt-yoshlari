import { describe, expect, it } from 'vitest'

import { maqola } from '@/lib/material/lexical'
import { bahoJami, bahoTogri, ishMuddati, type Mazmun, oxshashlik, tekshiruv, youtubeId } from '@/lib/material/tur'

const M: Mazmun = { title: 'Kitobxonlar klubi ish boshladi', excerpt: 'Klub har shanba kuni yig‘iladi, birinchi uchrashuvda 40 talaba qatnashdi.', body: 'a'.repeat(250), eventDate: '2026-12-26T10:00:00.000Z', eventPlace: 'Kutubxona', albumType: '', video: '', authorName: 'Namunova Malika', photos: [{ id: 1, alt: 'Klub yig‘ilishi' }], rozi: true, huquq: true, togri: true, voyaga: false }
const yoq = (t: Parameters<typeof tekshiruv>[0], m: Partial<Mazmun>) => tekshiruv(t, { ...M, ...m }, Date.parse('2026-12-29T00:00:00Z')).filter((x) => x.shart && !x.ok).length

describe('Tashkilot materiallari', () => {
  it('to‘liq material o‘tadi, kamchiligi bori to‘xtatiladi', () => {
    expect(yoq('yangilik', {})).toBe(0)
    expect(yoq('yangilik', { rozi: false })).toBe(1)
    expect(yoq('yangilik', { photos: [{ id: 1, alt: '' }] })).toBe(1)
    expect(yoq('yangilik', { photos: [] })).toBe(1)
    expect(yoq('maqola', {})).toBe(1)
    expect(yoq('tadbir', {})).toBe(1) // o‘tib ketgan sana
    expect(yoq('tadbir', { eventDate: '2027-01-10T10:00:00.000Z' })).toBe(0)
    expect(yoq('albom', {})).toBe(1)
    expect(yoq('video', { video: 'https://youtu.be/hSJUcwB0qUM', photos: [] })).toBe(0)
  })
  it('YouTube havolasi', () => {
    expect(youtubeId('https://www.youtube.com/watch?v=hSJUcwB0qUM&t=5')).toBe('hSJUcwB0qUM')
    expect(youtubeId('https://youtube.com/shorts/hSJUcwB0qUM')).toBe('hSJUcwB0qUM')
    expect(youtubeId('https://yomon.uz/watch?v=hSJUcwB0qUM')).toBeNull()
    expect(youtubeId('javascript:alert(1)')).toBeNull()
  })
  it('ish vaqti bo‘yicha muddat', () => {
    const t = (s: string, n: number) => ishMuddati(new Date(`${s}+05:00`), n).toISOString()
    expect(t('2026-12-29T10:00:00', 4)).toBe('2026-12-29T09:00:00.000Z') // seshanba 14:00
    expect(t('2026-12-29T16:00:00', 9)).toBe('2026-12-30T11:00:00.000Z') // ertasi 16:00
    expect(t('2027-01-08T17:00:00', 4)).toBe('2027-01-11T07:00:00.000Z') // juma → dushanba 12:00
    expect(t('2026-12-31T15:00:00', 9)).toBe('2027-01-04T10:00:00.000Z') // 1-yanvar bayram: payshanba → dushanba 15:00
    expect(t('2027-03-08T10:00:00', 4)).toBe('2027-03-09T08:00:00.000Z') // 8-mart dushanba bayram → seshanba 13:00
    expect(t('2027-01-02T12:00:00', 9)).toBe('2027-01-04T13:00:00.000Z') // shanba → dushanba 18:00
  })
  it('baho 20–100', () => {
    expect(bahoJami({ dolzarb: 5, aniq: 4, matn: 4, media: 4, foyda: 4 })).toBe(84)
    expect(bahoTogri({ dolzarb: 5, aniq: 4, matn: 4, media: 6, foyda: 4 })).toBe(false)
    expect(bahoTogri({ dolzarb: 5 })).toBe(false)
  })
  it('o‘xshashlik', () => {
    expect(oxshashlik('Universitetda kitobxonlar klubi ochildi', 'Kitobxonlar klubi universitetda ochildi!')).toBeGreaterThan(0.6)
    expect(oxshashlik('Kitobxonlar klubi ochildi', 'Futbol bo‘yicha birinchilik')).toBeLessThan(0.2)
  })
  it('matn maqola shakliga o‘tadi, HTML ishlamaydi', () => {
    const c = (maqola('## Bosh\nBirinchi\nqator\n\n- bir\n- ikki\n\n<script>x</script>') as unknown as { root: { children: { type: string; children: { text?: string; type: string }[] }[] } }).root.children
    expect(c.map((x) => x.type)).toEqual(['heading', 'paragraph', 'list', 'paragraph'])
    expect(c[3].children[0].text).toBe('<script>x</script>')
  })
})
