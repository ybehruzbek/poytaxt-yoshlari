import { describe, expect, it } from 'vitest'

import { ismTaklif, ismTekshir } from '@/lib/guvohnoma/ism-ru'
import { yangiAlifboda } from '@/lib/tgchat/alifbo'
import { LUGAT_ANKETA } from '@/lib/til/lugat-anketa'
import { LUGAT_BOT } from '@/lib/til/lugat-bot'
import { LUGAT_MENYU } from '@/lib/til/lugat-menyu'
import { LUGAT_SAYT } from '@/lib/til/lugat-sayt'
import { LUGAT_TADBIR } from '@/lib/til/lugat-tadbir'
import { ruscha } from '@/lib/til/ruscha'

describe('ruscha chiqarish', () => {
  it('o‘zgaruvchi, son shakli va ichki so‘zlar', () => {
    expect(ruscha('“Faol” bosqichigacha 3 ta tadbir')).toBe('До ступени “Активист” 3 мероприятия')
    expect(ruscha(' Umumiy ')).toBe(' Обзор ')
    expect(ruscha('Lug‘atda yo‘q gap.')).toBeNull()
  })
  it('lug‘atda o‘zgaruvchilar ikki tomonda bir xil', () => {
    const son = (s: string) => [...new Set([...s.matchAll(/\{(\d)/g)].map((x) => x[1]))].sort().join()
    const xato = `${LUGAT_BOT}\n${LUGAT_SAYT}\n${LUGAT_TADBIR}\n${LUGAT_MENYU}\n${LUGAT_ANKETA}`.split('\n').filter((q) => q.includes(' => ')).filter((q) => { const [a, b] = q.split(' => '); return !b?.trim() || son(a) !== son(b) })
    expect(xato).toEqual([])
  })
  it('bot xabari: HTML, tugma va sayt havolasi', () => {
    const r = yangiAlifboda({ parse_mode: 'HTML', text: '<b>Bilib qo‘ying</b>\n\nBoshlash', reply_markup: { inline_keyboard: [[{ text: 'Boshlash', callback_data: 'sh' }]] } }, 'ru')
    expect(r.text).toBe('<b>Важно знать</b>\n\nНачать')
    expect(r.reply_markup.inline_keyboard[0][0]).toEqual({ text: 'Начать', callback_data: 'sh' })
  })
  it('kirillcha ism: taklif va begona ismni rad etish', () => {
    const m = { lastName: 'Shukurov', firstName: 'Eldor', patronymic: 'G‘ayrat o‘g‘li' }
    expect(ismTaklif(m)).toEqual({ f: 'Шукуров', i: 'Элдор', o: 'Гайрат угли' })
    expect(ismTekshir(m, { f: 'Шукуров', i: 'Эльдор', o: 'Гайратович' })?.i).toBe('Эльдор')
    expect(ismTekshir(m, { f: 'Иванов', i: 'Элдор', o: 'Гайрат угли' })).toBeNull()
    // qisqa ismda bitta harf ham boshqa odam: Али emas, Вали
    expect(ismTekshir({ lastName: 'Karimov', firstName: 'Ali', patronymic: '' }, { f: 'Каримов', i: 'Вали', o: '' })).toBeNull()
    expect(ismTekshir({ lastName: 'Karimov', firstName: 'Ali', patronymic: '' }, { f: 'Каримов', i: 'Али', o: 'Я' })).toBeNull()
    expect(ismTekshir({ lastName: 'Yo‘ldoshev', firstName: 'Jamshid', patronymic: '' }, { f: 'Юлдашев', i: 'Джамшид', o: '' })).not.toBeNull()
  })
})
